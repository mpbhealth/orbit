export function publicAccountsError(internal?: string | null): string {
  if (internal && /not configured/i.test(internal)) {
    return "ARYX Accounts is not configured on this host.";
  }
  return "ARYX Accounts request failed. Try again or contact an Orbit host admin.";
}
