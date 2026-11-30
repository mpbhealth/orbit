const DEFAULT_ACCOUNTS_URL = "https://app.aryx.pro";
const ALLOWED_ACCOUNTS_HOSTS = new Set(["app.aryx.pro", "accounts.aryx.pro"]);

export function resolveAccountsPublicUrl(raw: string | undefined): string {
  const value = (raw || DEFAULT_ACCOUNTS_URL).replace(/\/$/, "");
  try {
    const parsed = new URL(value);
    const local = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (local) {
      return parsed.protocol === "http:" || parsed.protocol === "https:"
        ? value
        : DEFAULT_ACCOUNTS_URL;
    }
    if (parsed.protocol !== "https:") return DEFAULT_ACCOUNTS_URL;
    if (!ALLOWED_ACCOUNTS_HOSTS.has(parsed.hostname)) return DEFAULT_ACCOUNTS_URL;
    return value;
  } catch {
    return DEFAULT_ACCOUNTS_URL;
  }
}

export function accountsUrl(): string {
  return resolveAccountsPublicUrl(
    process.env.NEXT_PUBLIC_ACCOUNTS_URL || process.env.ACCOUNTS_URL
  );
}

/**
 * Where a person signs in to ARYX Accounts and is handed back to Orbit (hub
 * Open mints the SSO ticket). Pending Orbit invitations activate on that
 * sign-in, so this is also the link an invite email carries.
 */
export function accountsLoginUrl(): string {
  const next = new URL("/login", `${accountsUrl()}/`);
  next.searchParams.set("app", "orbit");
  next.searchParams.set("next", "/open/orbit");
  return next.toString();
}

/**
 * The ARYX Accounts Supabase API origin Orbit may call: hosted Supabase over
 * https, or a local stack. Anything else is refused, so a mistyped env var
 * cannot send tickets to another host.
 */
export function isAllowedAccountsApiUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (local) return parsed.protocol === "http:" || parsed.protocol === "https:";
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

function base64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const b64 = segment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const parsed: unknown = JSON.parse(atob(padded));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * True only for a key that is public by design: `sb_publishable_…`, or a
 * legacy JWT whose role claim is `anon`. Secret keys and service-role JWTs are
 * refused, so a privileged key pasted into the wrong variable is never sent.
 */
export function isPublishableAccountsKey(key: string | null | undefined): boolean {
  const k = (key ?? "").trim();
  if (!k) return false;
  if (k.startsWith("sb_publishable_")) return true;
  if (k.startsWith("sb_secret_")) return false;
  const parts = k.split(".");
  if (parts.length !== 3) return false;
  return base64UrlJson(parts[1] ?? "")?.role === "anon";
}

export type AccountsRedeemConfig =
  | { ok: true; url: string; publishableKey: string }
  | { ok: false; reason: string };

/**
 * ARYX Accounts API origin + publishable key for the public
 * `redeem-sso-ticket` edge function.
 *
 * Orbit holds no privileged ARYX Accounts credential. The retired
 * `ACCOUNTS_SERVICE_ROLE_KEY` is deliberately not read anywhere; delete it
 * from every environment (see README, "ARYX Accounts sign-in").
 */
export function accountsRedeemConfig(
  env: Record<string, string | undefined> = process.env
): AccountsRedeemConfig {
  const rawUrl = (env.ACCOUNTS_SUPABASE_URL || "").trim();
  if (!rawUrl) return { ok: false, reason: "ACCOUNTS_SUPABASE_URL missing" };
  if (!isAllowedAccountsApiUrl(rawUrl)) {
    return { ok: false, reason: "ACCOUNTS_SUPABASE_URL is not an allowed Supabase origin" };
  }
  const url = new URL(rawUrl).origin;
  const key = (env.ACCOUNTS_ANON_KEY || "").trim();
  if (!key) return { ok: false, reason: "ACCOUNTS_ANON_KEY missing" };
  if (!isPublishableAccountsKey(key)) {
    return { ok: false, reason: "ACCOUNTS_ANON_KEY is not a publishable/anon key" };
  }
  return { ok: true, url, publishableKey: key };
}
