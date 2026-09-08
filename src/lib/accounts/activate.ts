import { createAdminClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/lib/utils/permissions";

export async function activatePendingInvitesForEmail(input: {
  email: string;
  userId: string;
  accountsOrgId?: string | null;
}): Promise<{ workspaceIds: string[] }> {
  const admin = await createAdminClient();
  const email = input.email.trim().toLowerCase();

  const { data: invitations } = await admin
    .from("workspace_invitations")
    .select("id, workspace_id, role, expires_at")
    .eq("status", "pending")
    .ilike("email", email);
  const now = Date.now();
  const workspaceIds: string[] = [];

  for (const invitation of invitations || []) {
    if (new Date(invitation.expires_at).getTime() <= now) {
      await admin
        .from("workspace_invitations")
        .update({ status: "expired" })
        .eq("id", invitation.id);
      continue;
    }

    if (input.accountsOrgId) {
      const { data: workspace } = await admin
        .from("workspaces")
        .select("id, accounts_org_id")
        .eq("id", invitation.workspace_id)
        .maybeSingle();
      if (workspace?.accounts_org_id && workspace.accounts_org_id !== input.accountsOrgId) {
        continue;
      }
    }

    const { error } = await admin.from("workspace_memberships").upsert(
      {
        workspace_id: invitation.workspace_id,
        user_id: input.userId,
        role: invitation.role as WorkspaceRole,
        status: "active",
      },
      { onConflict: "workspace_id,user_id" }
    );

    if (error) {
      console.error("activate invitation membership", error);
      continue;
    }

    await admin
      .from("workspace_invitations")
      .update({
        status: "accepted",
        accepted_at: new Date().toISOString(),
        accepted_user_id: input.userId,
      })
      .eq("id", invitation.id);

    workspaceIds.push(invitation.workspace_id);
  }

  return { workspaceIds };
}
