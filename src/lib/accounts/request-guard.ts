/**
 * Request checks for `/auth/sso` that run before any ticket is redeemed.
 *
 * The hub always hands a ticket to `/sso/callback#ticket=…`; that page then
 * navigates to `/auth/sso?ticket=…` from Orbit's own origin. So a browser's
 * `Sec-Fetch-Site` on a genuine request is `same-origin` (or `none` when the
 * URL is opened directly). A link from another site straight to `/auth/sso`
 * is refused here, before Accounts is called or anything is written.
 *
 * Pure: no Next, Supabase or env access.
 */

/** Per IP, per server instance. Generous enough for an office behind one NAT. */
export const SSO_RATE_LIMIT = { limit: 30, windowMs: 60 * 1000 } as const;

const ALLOWED_FETCH_SITES = new Set(["same-origin", "none"]);

/**
 * True when a browser says this request came from another site (or a sibling
 * subdomain). A missing header (older browser, non-browser client) is allowed:
 * the ticket itself is still single-use, short-lived and pinned to Orbit.
 */
export function isForeignSsoNavigation(headers: Pick<Headers, "get">): boolean {
  const site = headers.get("sec-fetch-site");
  if (site === null) return false;
  return !ALLOWED_FETCH_SITES.has(site.trim().toLowerCase());
}

/** The client IP for rate limiting: the first X-Forwarded-For hop, else "unknown". */
export function ssoRateLimitKey(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for") ?? headers.get("x-real-ip") ?? "";
  const ip = forwarded.split(",")[0]?.trim() || "unknown";
  return `auth-sso:${ip.slice(0, 64)}`;
}
