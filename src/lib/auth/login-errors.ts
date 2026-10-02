/**
 * Copy for `/login?error=<code>`. Codes are fixed strings set by Orbit's own
 * auth routes; anything unknown shows nothing, so a crafted URL cannot put
 * arbitrary text on the sign-in page.
 */
const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  missing_sso_ticket:
    "The ARYX sign-in link was incomplete. Open Orbit from ARYX Accounts again.",
  sso_failed:
    "This sign-in link is invalid or has expired. Open Orbit from ARYX Accounts again.",
  sso_unavailable: "ARYX Accounts could not be reached. Try again in a moment.",
  sso_account_disabled:
    "This account is disabled. Ask your Orbit administrator for help.",
  sso_email_unverified:
    "Your email address is not verified in ARYX Accounts. Verify it, then open Orbit again.",
  sso_upgrade_pending:
    "Orbit can't confirm this ARYX sign-in yet. Try again later, or sign in with your Orbit password.",
  sso_rate_limited: "Too many sign-in attempts. Wait a minute, then open Orbit from ARYX Accounts again.",
  sso_operator_link_required:
    "This email belongs to an Orbit account that cannot be linked automatically. Ask your Orbit administrator to link your ARYX sign-in.",
  auth_callback_error: "Sign-in could not be completed. Try again.",
};

export function loginErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return Object.prototype.hasOwnProperty.call(LOGIN_ERROR_MESSAGES, code)
    ? LOGIN_ERROR_MESSAGES[code]
    : null;
}
