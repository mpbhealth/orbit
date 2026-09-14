import { tryCreateAccountsAdmin } from "./client";
import { accountsInviteUrl } from "./config";
import { publicAccountsError } from "./errors";
import { accountsInviteFromExisting } from "./invite-result";

export type SyncedAccountsOrg = {
  accounts_org_id: string;
  enrollflow_org_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
};

export async function listSyncedAccountsOrgs(): Promise<SyncedAccountsOrg[]> {
  const admin = tryCreateAccountsAdmin();
  if (!admin) return [];

  const { data, error } = await admin.rpc("list_synced_enrollflow_orgs");
  if (error || !data) {
    console.error("list_synced_enrollflow_orgs");
    return [];
  }

  return (data as SyncedAccountsOrg[]).filter((row) => row.enrollflow_org_id);
}

export async function grantOrbitLicense(accountsOrgId: string): Promise<{ ok: boolean; error?: string }> {
  const admin = tryCreateAccountsAdmin();
  if (!admin) {
    return { ok: false, error: publicAccountsError("not configured") };
  }

  const { error } = await admin.rpc("grant_trial", {
    p_org: accountsOrgId,
    p_app: "orbit",
  });

  if (error) {
    console.error("grant_trial");
    return { ok: false, error: publicAccountsError(error.message) };
  }
  return { ok: true };
}

export type AccountsInviteRole = "admin" | "member";

export async function createAccountsOrgInvitation(input: {
  orgId: string;
  email: string;
  role: AccountsInviteRole;
}): Promise<{ id: string; token: string; expires_at: string } | { error: string }> {
  const admin = tryCreateAccountsAdmin();
  if (!admin) {
    return { error: publicAccountsError("not configured") };
  }
  const email = input.email.trim().toLowerCase();

  const { data: existing } = await admin
    .from("org_invitations")
    .select("id, token, expires_at, status")
    .eq("org_id", input.orgId)
    .eq("status", "pending")
    .ilike("email", email)
    .maybeSingle();

  if (existing) {
    const { data: resent, error: resendError } = await admin.rpc("resend_org_invitation", {
      p_invite: existing.id,
    });
    if (resendError) {
      console.error("resend_org_invitation");
      if (existing.token) {
        return accountsInviteFromExisting(existing);
      }
      return { error: publicAccountsError(resendError.message) };
    }
    const row = Array.isArray(resent) ? resent[0] : resent;
    return accountsInviteFromExisting(existing, row);
  }

  const { data, error } = await admin
    .from("org_invitations")
    .insert({
      org_id: input.orgId,
      email,
      role: input.role,
      app_slugs: ["orbit"],
    })
    .select("id, token, expires_at")
    .single();

  if (error || !data) {
    console.error("create_org_invitation");
    return { error: publicAccountsError(error?.message) };
  }

  return data;
}

export async function listPendingAccountsInviteUrls(
  orgId: string,
  emails: string[]
): Promise<Record<string, string>> {
  const admin = tryCreateAccountsAdmin();
  const normalized = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
  if (!admin || normalized.length === 0) return {};

  const { data, error } = await admin
    .from("org_invitations")
    .select("email, token")
    .eq("org_id", orgId)
    .eq("status", "pending")
    .in("email", normalized);

  if (error || !data) {
    console.error("list_pending_org_invitations");
    return {};
  }

  const urls: Record<string, string> = {};
  for (const row of data) {
    if (!row.email || !row.token) continue;
    urls[row.email.toLowerCase()] = accountsInviteUrl(row.token);
  }
  return urls;
}

export async function revokeAccountsOrgInvitation(inviteId: string): Promise<{ error?: string }> {
  const admin = tryCreateAccountsAdmin();
  if (!admin) return { error: publicAccountsError("not configured") };

  const { error } = await admin.rpc("revoke_org_invitation", { p_invite: inviteId });
  if (error) {
    console.error("revoke_org_invitation");
    return { error: publicAccountsError(error.message) };
  }
  return {};
}

export async function redeemAccountsSsoTicket(ticket: string): Promise<{
  sub: string;
  email: string;
  full_name: string | null;
  org_id: string;
  org_name: string | null;
  org_slug: string | null;
  member_role: string | null;
} | { error: string }> {
  const admin = tryCreateAccountsAdmin();
  if (!admin) {
    return { error: publicAccountsError("not configured") };
  }

  const { data, error } = await admin.rpc("redeem_sso_ticket", {
    p_ticket: ticket,
    p_app: "orbit",
  });

  if (error) {
    console.error("redeem_sso_ticket");
    return { error: publicAccountsError(error.message) };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.email) {
    return { error: "Invalid or expired Accounts ticket" };
  }

  return {
    sub: row.sub,
    email: row.email,
    full_name: row.full_name ?? null,
    org_id: row.org_id,
    org_name: row.org_name ?? null,
    org_slug: row.org_slug ?? null,
    member_role: row.member_role ?? null,
  };
}
