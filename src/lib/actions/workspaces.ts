"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { WorkspaceMembership } from "@/types/database.types";
import { auditServerAction } from "@/lib/utils/audit-log";
import { requireWorkspaceMember } from "@/lib/auth/tenant";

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
  data?: T;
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

/**
 * Get workspace members
 */
export async function getWorkspaceMembers(workspaceId: string) {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return [];
  }

  const { data, error } = await access.supabase
    .from("workspace_memberships")
    .select(`
      role,
      status,
      created_at,
      user:profiles (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  if (error) {
    return [];
  }

  return data;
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

  const { error } = await access.supabase
    .from("workspace_memberships")
    .update({ role })
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("workspace.member.role_change", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "membership",
    entity_id: userId,
    metadata: { role },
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

  const { workspaceId, email, role } = result.data;
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  // Auth admin lookup only after workspace membership is proven.
  const adminClient = await createAdminClient();
  const { data: users, error: userError } = await adminClient.auth.admin.listUsers();

  if (userError) {
    return { success: false, error: "Failed to find user" };
  }

  const user = users.users.find((u) => u.email === email);

  if (!user) {
    return { success: false, error: "User not found. They must create an account first." };
  }

  const { data: existing } = await access.supabase
    .from("workspace_memberships")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .single();

  if (existing) {
    return { success: false, error: "User is already a member of this workspace" };
  }

  const { error } = await access.supabase.from("workspace_memberships").insert({
    workspace_id: workspaceId,
    user_id: user.id,
    role,
    status: "active",
  });

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("workspace.member.add", access.user.id, {
    workspace_id: workspaceId,
    entity_type: "membership",
    entity_id: user.id,
    metadata: { role, email },
  });

  const { data: workspace } = await access.supabase
    .from("workspaces")
    .select("name")
    .eq("id", workspaceId)
    .maybeSingle();
  const { notifyInviteEmail } = await import("@/lib/mail/transactional");
  void notifyInviteEmail({
    workspaceId,
    workspaceName: workspace?.name || "Orbit",
    userId: user.id,
    role,
  });

  revalidatePath("/", "layout");
  return { success: true };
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

