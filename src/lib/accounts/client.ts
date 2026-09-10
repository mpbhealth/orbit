import { createClient } from "@supabase/supabase-js";
import { isAllowedAccountsAdminUrl } from "./config";

export function createAccountsAdmin() {
  if (typeof window !== "undefined") {
    throw new Error("ARYX Accounts is not configured.");
  }

  const url = process.env.ACCOUNTS_SUPABASE_URL;
  const key = process.env.ACCOUNTS_SERVICE_ROLE_KEY;
  if (!url || !key || !isAllowedAccountsAdminUrl(url)) {
    throw new Error("ARYX Accounts is not configured.");
  }

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function tryCreateAccountsAdmin() {
  try {
    return createAccountsAdmin();
  } catch {
    return null;
  }
}
