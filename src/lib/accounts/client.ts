import { createClient } from "@supabase/supabase-js";

export function createAccountsAdmin() {
  const url = process.env.ACCOUNTS_SUPABASE_URL;
  const key = process.env.ACCOUNTS_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "ARYX Accounts is not configured. Set ACCOUNTS_SUPABASE_URL and ACCOUNTS_SERVICE_ROLE_KEY."
    );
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
