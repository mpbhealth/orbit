/**
 * Redeem a single-use ARYX Accounts SSO ticket for Orbit.
 *
 * LEAST PRIVILEGE. The ticket goes to Accounts' public `redeem-sso-ticket`
 * edge function with the Accounts PUBLISHABLE (anon) key — the same path ARYX
 * CRM and AdvisorIQ use. Orbit never calls `redeem_sso_ticket` itself and
 * holds no Accounts service-role key: that key bypasses RLS on the whole
 * Accounts database, and redemption does not need it. The edge function
 * consumes the ticket atomically, refuses banned and deleted users, and
 * reports whether Accounts has verified the email.
 *
 * Nothing from the upstream response other than the parsed claims leaves this
 * module: callers get a stable code, never Accounts' error text.
 *
 * Pure apart from `fetch` (injectable), so unit tests drive every branch.
 */
import { accountsRedeemConfig } from "./config";
import { isPlausibleEmail, normalizeEmail } from "./email";

export const ORBIT_APP_SLUG = "orbit";

const REDEEM_TIMEOUT_MS = 10_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * create_sso_ticket mints 64 hex characters today. Accepted loosely (URL-safe,
 * bounded) so a future mint format does not break sign-in; the edge function
 * applies its own bound.
 */
const TICKET = /^[A-Za-z0-9_-]{32,512}$/;

/** How far Accounts vouches for the email in the ticket. */
export type EmailState = "verified" | "unverified" | "unknown";

export type RedeemedClaims = {
  sub: string;
  email: string;
  full_name: string | null;
  org_id: string;
  org_name: string | null;
  org_slug: string | null;
  member_role: string | null;
  license_status: string | null;
  trial_ends_at: string | null;
  /**
   * `unknown` when the response carries no verification signal at all — an
   * Accounts deployment older than 2026-10-02. Sign-in then runs in compat
   * mode (see link-policy.ts).
   */
  emailState: EmailState;
};

/** Stable, browser-safe outcome codes. */
export type RedeemFailureCode =
  | "ticket_rejected"
  | "account_disabled"
  | "accounts_unavailable"
  | "not_configured";

export type RedeemResult =
  | { ok: true; claims: RedeemedClaims }
  | { ok: false; code: RedeemFailureCode; status?: number };

export function isWellFormedTicket(ticket: unknown): ticket is string {
  return typeof ticket === "string" && TICKET.test(ticket);
}

/**
 * Only Accounts' explicit `email_verified` boolean counts. `true` is verified;
 * the field present with any other value (false, null, "true", 1) is
 * unverified; the field absent is `unknown` (an Accounts deployment older than
 * 2026-10-02). `email_confirmed_at` is ignored: Accounts never sends it, and
 * it lacks the same-email check Accounts applies before saying `true`.
 */
export function emailStateOf(body: Record<string, unknown>): EmailState {
  if (!Object.prototype.hasOwnProperty.call(body, "email_verified")) return "unknown";
  return body.email_verified === true ? "verified" : "unverified";
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** Claims from a 200 response, or null when they are unusable. */
export function parseRedeemBody(body: unknown): RedeemedClaims | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const sub = typeof b.sub === "string" ? b.sub.trim() : "";
  const orgId = typeof b.org_id === "string" ? b.org_id.trim() : "";
  if (!UUID.test(sub) || !UUID.test(orgId)) return null;
  if (!isPlausibleEmail(b.email)) return null;
  // The request pins app_slug; a response that names another app is refused.
  // No audience field at all is accepted (current Accounts builds omit it).
  for (const field of ["app_slug", "app"] as const) {
    const audience = b[field];
    if (audience !== undefined && audience !== null && audience !== ORBIT_APP_SLUG) {
      return null;
    }
  }
  return {
    sub: sub.toLowerCase(),
    email: normalizeEmail(b.email),
    full_name: optionalText(b.full_name),
    org_id: orgId.toLowerCase(),
    org_name: optionalText(b.org_name),
    org_slug: optionalText(b.org_slug),
    member_role: optionalText(b.member_role)?.toLowerCase() ?? null,
    license_status: optionalText(b.license_status),
    trial_ends_at: optionalText(b.trial_ends_at),
    emailState: emailStateOf(b),
  };
}

/** Map an upstream HTTP status to a stable code. */
export function failureCodeForStatus(status: number): RedeemFailureCode {
  // invalid, expired, already used, wrong app, or malformed request
  if (status === 400 || status === 401 || status === 409 || status === 410) {
    return "ticket_rejected";
  }
  // banned, soft-deleted or missing Accounts user
  if (status === 403) return "account_disabled";
  // 404 (function not deployed), 405, 429, 5xx, anything else
  return "accounts_unavailable";
}

export async function redeemAccountsTicket(
  ticket: string,
  opts: {
    env?: Record<string, string | undefined>;
    fetchImpl?: typeof fetch;
  } = {}
): Promise<RedeemResult> {
  if (!isWellFormedTicket(ticket)) return { ok: false, code: "ticket_rejected" };

  const config = accountsRedeemConfig(opts.env ?? process.env);
  if (!config.ok) {
    console.error(`accounts sso: redeem not configured (${config.reason})`);
    return { ok: false, code: "not_configured" };
  }
  const doFetch = opts.fetchImpl ?? fetch;

  let res: Response;
  try {
    res = await doFetch(`${config.url}/functions/v1/redeem-sso-ticket`, {
      method: "POST",
      headers: {
        apikey: config.publishableKey,
        Authorization: `Bearer ${config.publishableKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ ticket, app_slug: ORBIT_APP_SLUG }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(REDEEM_TIMEOUT_MS),
    });
  } catch {
    // The ticket is never logged.
    console.error("accounts sso: redeem request failed");
    return { ok: false, code: "accounts_unavailable" };
  }

  if (!res.ok) {
    // The body may carry upstream detail; it is drained, never returned.
    await res.text().catch(() => "");
    console.error(`accounts sso: redeem refused (status ${res.status})`);
    return { ok: false, code: failureCodeForStatus(res.status), status: res.status };
  }

  const body = (await res.json().catch(() => null)) as unknown;
  const claims = parseRedeemBody(body);
  if (!claims) {
    console.error("accounts sso: redeem response unusable");
    return { ok: false, code: "ticket_rejected", status: res.status };
  }
  return { ok: true, claims };
}
