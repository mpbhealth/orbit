export function accountsUrl(): string {
  return (
    process.env.NEXT_PUBLIC_ACCOUNTS_URL ||
    process.env.ACCOUNTS_URL ||
    "https://accounts.aryx.pro"
  ).replace(/\/$/, "");
}

export function accountsInviteUrl(token: string): string {
  return `${accountsUrl()}/invite/${token}`;
}

export function accountsLoginUrl(returnTo: string): string {
  const next = new URL("/login", `${accountsUrl()}/`);
  next.searchParams.set("app", "orbit");
  next.searchParams.set("return_to", returnTo);
  return next.toString();
}

export function accountsConfigured(): boolean {
  return Boolean(
    process.env.ACCOUNTS_SUPABASE_URL && process.env.ACCOUNTS_SERVICE_ROLE_KEY
  );
}
