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

export function accountsInviteUrl(token: string): string {
  return `${accountsUrl()}/invite/${encodeURIComponent(token)}`;
}

export function accountsLoginUrl(): string {
  const next = new URL("/login", `${accountsUrl()}/`);
  next.searchParams.set("app", "orbit");
  next.searchParams.set("next", "/open/orbit");
  return next.toString();
}

export function isAllowedAccountsAdminUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const local = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (local) return parsed.protocol === "http:" || parsed.protocol === "https:";
    return parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

export function accountsConfigured(): boolean {
  const url = process.env.ACCOUNTS_SUPABASE_URL;
  const key = process.env.ACCOUNTS_SERVICE_ROLE_KEY;
  return Boolean(url && key && isAllowedAccountsAdminUrl(url));
}
