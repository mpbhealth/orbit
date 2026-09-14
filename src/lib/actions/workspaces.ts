"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { WorkspaceMembership } from "@/types/database.types";
import { auditServerAction } from "@/lib/utils/audit-log";
import { findAuthUserByEmail } from "@/lib/auth/find-user";
import { requireWorkspaceMember, type TenantOk } from "@/lib/auth/tenant";
import { getUserWorkspaces } from "@/lib/db/workspaces";
import type { WorkspaceWithRole } from "@/types/app.types";
import {
  createAccountsOrgInvitation,
  grantOrbitLicense,
  listSyncedAccountsOrgs,
  revokeAccountsOrgInvitation,
} from "@/lib/accounts/orgs";
import { accountsConfigured, accountsInviteUrl } from "@/lib/accounts/config";
import type { SyncedAccountsOrg } from "@/lib/accounts/orgs";
import {
  accountsRoleFromOrbitRole,
  canChangeMemberRole,
  canRemoveWorkspaceMember,
  isWorkspaceRole,
} from "@/lib/utils/permissions";
import type { WorkspaceRole } from "@/lib/utils/permissions";
import { ensureSoftwareDevelopmentTemplate } from "@/lib/support/ensure-template";

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const createWorkspaceSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
});

const inviteMemberSchema = z.object({
  workspaceId: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(["admin", "member", "viewer"]),
});

// ============================================================================
// RESULT TYPE
// ============================================================================

export interface ActionResult<T = void> {
  success: boolean;
  error?: string;
  warning?: string;
  data?: T;
}

export async function listMyWorkspacesAction(): Promise<WorkspaceWithRole[]> {
  return getUserWorkspaces();
}

// ============================================================================
// WORKSPACE ACTIONS
// ============================================================================

/**
 * Create a new workspace
 */
export async function createWorkspace(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const result = createWorkspaceSchema.safeParse({
    name: formData.get("name"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  // Tenant bootstrap: service role insert after getUser(). User-role INSERT
  // can fail RLS when the action's REST client has no JWT, and RETURNING
  // can fail before the owner-membership trigger is visible to SELECT.
  const admin = await createAdminClient();
  const { data, error } = await admin
    .from("workspaces")
    .insert({
      name: result.data.name,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    console.error("Workspace creation error:", error);
    return { success: false, error: error.message };
  }

  const { error: membershipError } = await admin
    .from("workspace_memberships")
    .upsert({
      workspace_id: data.id,
      user_id: user.id,
      role: "owner",
      status: "active",
    }, {
      onConflict: "workspace_id,user_id",
    });

  if (membershipError) {
    console.error("Membership creation error:", membershipError);
    // Still return success since workspace was created
  }

  // Log audit event
  await auditServerAction("workspace.create", user.id, {
    workspace_id: data.id,
    entity_type: "workspace",
    entity_id: data.id,
    metadata: { name: result.data.name },
  });

  await ensureSoftwareDevelopmentTemplate(data.id, user.id);

  revalidatePath("/", "layout");
  return { success: true, data: { id: data.id } };
}

/**
 * Update workspace name
 */
export async function updateWorkspace(
  workspaceId: string,
  formData: FormData
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "owner" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const name = formData.get("name") as string;

  if (!name || name.length < 2) {
    return { success: false, error: "Name must be at least 2 characters" };
  }

  const { error } = await access.supabase
    .from("workspaces")
    .update({ name })
    .eq("id", workspaceId);

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("workspace.update", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "workspace",
    entity_id: workspaceId,
    metadata: { name },
  });

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Owner/admin: mark this workspace as a practice space.
 */
export async function setWorkspaceTrainingMode(
  workspaceId: string,
  enabled: boolean
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase.rpc("set_workspace_training_mode", {
    p_workspace_id: workspaceId,
    p_enabled: enabled,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("workspace.update", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "workspace",
    entity_id: workspaceId,
    metadata: { training_mode: enabled },
  });

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete a workspace (owner only)
 */
export async function deleteWorkspace(workspaceId: string): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "owner" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("workspaces")
    .delete()
    .eq("id", workspaceId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function listWorkspaceAccountsOrgs(
  workspaceId: string
): Promise<SyncedAccountsOrg[]> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) return [];
  return listSyncedAccountsOrgs();
}

export async function setWorkspaceAccountsOrg(
  workspaceId: string,
  accountsOrgId: string | null
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  if (accountsOrgId) {
    const orgs = await listSyncedAccountsOrgs();
    if (!orgs.some((org) => org.accounts_org_id === accountsOrgId)) {
      return { success: false, error: "Choose an Accounts org that is synced from EnrollFlow" };
    }
    const licensed = await grantOrbitLicense(accountsOrgId);
    if (!licensed.ok) {
      return { success: false, error: licensed.error };
    }
  }

  const { error } = await access.supabase
    .from("workspaces")
    .update({ accounts_org_id: accountsOrgId })
    .eq("id", workspaceId);

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("workspace.update", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "workspace",
    entity_id: workspaceId,
    metadata: { accounts_org_id: accountsOrgId },
  });

  revalidatePath("/", "layout");
  return { success: true };
}

async function countWorkspaceOwners(
  supabase: TenantOk["supabase"],
  workspaceId: string
) {
  const { count } = await supabase
    .from("workspace_memberships")
    .select("user_id", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .eq("role", "owner");
  return count ?? 0;
}

/**
 * Update member role
 */
export async function updateMemberRole(
  workspaceId: string,
  userId: string,
  role: WorkspaceMembership["role"]
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  if (!isWorkspaceRole(role) || !access.role) {
    return { success: false, error: "Invalid access level" };
  }

  const { data: target } = await access.supabase
    .from("workspace_memberships")
    .select("user_id, role, status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!target || target.status !== "active") {
    return { success: false, error: "Member not found" };
  }

  const ownerCount = await countWorkspaceOwners(access.supabase, workspaceId);
  const decision = canChangeMemberRole({
    actorRole: access.role as WorkspaceRole,
    actorUserId: access.user.id,
    targetUserId: userId,
    currentRole: target.role,
    nextRole: role,
    ownerCount,
  });
  if (!decision.allowed) {
    return { success: false, error: decision.reason };
  }

  const { data, error } = await access.supabase
    .from("workspace_memberships")
    .update({ role })
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .select("user_id")
    .maybeSingle();

  if (error) {
    return { success: false, error: error.message };
  }
  if (!data) {
    return { success: false, error: "Access change was blocked" };
  }

  await auditServerAction("workspace.member.role_change", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "membership",
    entity_id: userId,
    metadata: { from: target.role, to: role },
  });

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Remove member from workspace
 */
export async function removeMember(
  workspaceId: string,
  userId: string
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { data: target } = await access.supabase
    .from("workspace_memberships")
    .select("user_id, role, status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!target) {
    return { success: false, error: "Member not found" };
  }

  const ownerCount = await countWorkspaceOwners(access.supabase, workspaceId);
  const decision = canRemoveWorkspaceMember({
    actorRole: access.role as WorkspaceRole,
    actorUserId: access.user.id,
    targetUserId: userId,
    targetRole: target.role,
    ownerCount,
  });
  if (!decision.allowed) {
    return { success: false, error: decision.reason };
  }

  const { error } = await access.supabase
    .from("workspace_memberships")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("workspace.member.remove", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "membership",
    entity_id: userId,
  });

  revalidatePath("/", "layout");
  return { success: true };
}

export async function inviteMemberByEmail(input: {
  workspaceId: string;
  email: string;
  role: "admin" | "member" | "viewer";
  allowExisting?: boolean;
  notify?: boolean;
}): Promise<ActionResult<{ userId?: string; alreadyMember: boolean; pending?: boolean }>> {
  const result = inviteMemberSchema.safeParse({
    workspaceId: input.workspaceId,
    email: input.email,
    role: input.role,
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { workspaceId, email, role } = result.data;
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { data: workspace } = await access.supabase
    .from("workspaces")
    .select("name, accounts_org_id")
    .eq("id", workspaceId)
    .maybeSingle();

  if (!workspace?.accounts_org_id) {
    return {
      success: false,
      error: "Map this workspace to an ARYX Accounts org (from EnrollFlow) before inviting.",
    };
  }

  if (!accountsConfigured()) {
    return { success: false, error: "ARYX Accounts is not configured on this host." };
  }

  const found = await findAuthUserByEmail(email);
  if (found.error) {
    return { success: false, error: found.error };
  }

  if (found.user) {
    const { data: existing } = await access.supabase
      .from("workspace_memberships")
      .select("user_id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", found.user.id)
      .maybeSingle();

    if (existing) {
      if (input.allowExisting) {
        return { success: true, data: { userId: found.user.id, alreadyMember: true } };
      }
      return { success: false, error: "User is already a member of this workspace" };
    }
  }

  const { data: pendingInvite } = await access.supabase
    .from("workspace_invitations")
    .select("id, email")
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .ilike("email", email)
    .maybeSingle();

  if (pendingInvite && !input.allowExisting) {
    return { success: false, error: "That email already has a pending invite" };
  }

  const accountsInvite = await createAccountsOrgInvitation({
    orgId: workspace.accounts_org_id,
    email,
    role: accountsRoleFromOrbitRole(role),
  });
  if ("error" in accountsInvite) {
    return { success: false, error: accountsInvite.error };
  }

  const invitationPayload = {
    workspace_id: workspaceId,
    email,
    role,
    status: "pending" as const,
    accounts_invite_id: accountsInvite.id,
    invited_by: access.user.id,
    expires_at: accountsInvite.expires_at,
  };

  const { data: invitation, error: inviteError } = pendingInvite
    ? await access.supabase
        .from("workspace_invitations")
        .update(invitationPayload)
        .eq("id", pendingInvite.id)
        .select("id")
        .maybeSingle()
    : await access.supabase
        .from("workspace_invitations")
        .insert(invitationPayload)
        .select("id")
        .maybeSingle();

  if (inviteError) {
    return { success: false, error: inviteError.message };
  }

  await auditServerAction("workspace.member.add", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "invitation",
    entity_id: invitation?.id || email,
    metadata: { role, email, pending: true },
  });

  let warning: string | undefined;
  if (input.notify !== false) {
    const { notifyInviteEmail, warningIfEmailNotSent } = await import(
      "@/lib/mail/transactional"
    );
    const emailed = await notifyInviteEmail({
      workspaceId,
      workspaceName: workspace.name || "Orbit",
      userId: access.user.id,
      to: email,
      role,
      pending: true,
      entityId: accountsInvite.id,
      actionUrl: accountsInviteUrl(accountsInvite.token),
    });
    warning = warningIfEmailNotSent(emailed);
  }

  revalidatePath("/", "layout");
  return {
    success: true,
    warning,
    data: { userId: found.user?.id, alreadyMember: false, pending: true },
  };
}

export async function revokeWorkspaceInvitation(
  workspaceId: string,
  invitationId: string
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { data: invitation } = await access.supabase
    .from("workspace_invitations")
    .select("id, accounts_invite_id")
    .eq("id", invitationId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (!invitation) {
    return { success: false, error: "Invitation not found" };
  }

  if (invitation.accounts_invite_id) {
    const revoked = await revokeAccountsOrgInvitation(invitation.accounts_invite_id);
    if (revoked.error) {
      return { success: false, error: revoked.error };
    }
  }

  const { error } = await access.supabase
    .from("workspace_invitations")
    .update({ status: "revoked" })
    .eq("id", invitationId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function resendWorkspaceInvitation(
  workspaceId: string,
  invitationId: string
): Promise<ActionResult<{ acceptUrl: string }>> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { data: invitation } = await access.supabase
    .from("workspace_invitations")
    .select("id, email, role, accounts_invite_id")
    .eq("id", invitationId)
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .maybeSingle();

  if (!invitation) {
    return { success: false, error: "Invitation not found" };
  }

  const { data: workspace } = await access.supabase
    .from("workspaces")
    .select("name, accounts_org_id")
    .eq("id", workspaceId)
    .maybeSingle();

  if (!workspace?.accounts_org_id) {
    return { success: false, error: "This workspace is not mapped to an Accounts org" };
  }

  const accountsInvite = await createAccountsOrgInvitation({
    orgId: workspace.accounts_org_id,
    email: invitation.email,
    role: accountsRoleFromOrbitRole(
      invitation.role === "owner" ? "admin" : invitation.role
    ),
  });
  if ("error" in accountsInvite) {
    return { success: false, error: accountsInvite.error };
  }

  await access.supabase
    .from("workspace_invitations")
    .update({
      accounts_invite_id: accountsInvite.id,
      expires_at: accountsInvite.expires_at,
    })
    .eq("id", invitation.id);

  const { notifyInviteEmail, warningIfEmailNotSent } = await import(
    "@/lib/mail/transactional"
  );
  const emailed = await notifyInviteEmail({
    workspaceId,
    workspaceName: workspace.name || "Orbit",
    userId: access.user.id,
    to: invitation.email,
    role: invitation.role,
    pending: true,
    entityId: `${accountsInvite.id}:resend`,
    actionUrl: accountsInviteUrl(accountsInvite.token),
  });
  revalidatePath("/", "layout");
  return {
    success: true,
    warning: warningIfEmailNotSent(emailed),
    data: { acceptUrl: accountsInviteUrl(accountsInvite.token) },
  };
}

/**
 * Invite a new member by email
 * Note: This creates a pending membership if user exists
 */
export async function inviteMember(formData: FormData): Promise<ActionResult> {
  const result = inviteMemberSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    email: formData.get("email"),
    role: formData.get("role"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const invited = await inviteMemberByEmail(result.data);
  if (!invited.success) {
    return { success: false, error: invited.error };
  }
  return { success: true, warning: invited.warning };
}

/**
 * Leave a workspace (non-owners only)
 */
export async function leaveWorkspace(workspaceId: string): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

  const { error } = await supabase
    .from("workspace_memberships")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

