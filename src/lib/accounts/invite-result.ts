export type AccountsInviteRow = {
  id: string;
  token: string;
  expires_at: string;
};

export function accountsInviteFromExisting(
  existing: AccountsInviteRow,
  resent?: { token?: string; expires_at?: string } | null
): AccountsInviteRow {
  return {
    id: existing.id,
    token: resent?.token || existing.token,
    expires_at: resent?.expires_at || existing.expires_at,
  };
}
