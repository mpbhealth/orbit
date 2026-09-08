/**
 * Permission utilities for client-side UI hints
 * NOTE: These are for UI display only - actual enforcement is via Supabase RLS
 */

export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type BoardRole = "admin" | "member" | "viewer";
export type AccountsOrgRole = "admin" | "member";

export const WORKSPACE_ROLES: WorkspaceRole[] = ["owner", "admin", "member", "viewer"];

export function isWorkspaceRole(value: string): value is WorkspaceRole {
  return (WORKSPACE_ROLES as readonly string[]).includes(value);
}

export function assignableWorkspaceRoles(actorRole: WorkspaceRole): WorkspaceRole[] {
  if (actorRole === "owner") return ["owner", "admin", "member", "viewer"];
  if (actorRole === "admin") return ["admin", "member", "viewer"];
  return [];
}

export function accountsRoleFromOrbitRole(
  role: Exclude<WorkspaceRole, "owner">
): AccountsOrgRole {
  return role === "admin" ? "admin" : "member";
}

export type MemberAccessDecision =
  | { allowed: true }
  | { allowed: false; reason: string };

export function canChangeMemberRole(input: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  targetUserId: string;
  currentRole: WorkspaceRole;
  nextRole: WorkspaceRole;
  ownerCount: number;
}): MemberAccessDecision {
  if (!canManageWorkspace(input.actorRole)) {
    return { allowed: false, reason: "Only owners and admins can change access" };
  }
  if (input.currentRole === input.nextRole) {
    return { allowed: true };
  }
  if (!assignableWorkspaceRoles(input.actorRole).includes(input.nextRole)) {
    return { allowed: false, reason: "Only an owner can grant owner access" };
  }
  if (input.currentRole === "owner" && input.actorRole !== "owner") {
    return { allowed: false, reason: "Only an owner can change an owner's access" };
  }
  if (input.currentRole === "owner" && input.nextRole !== "owner" && input.ownerCount <= 1) {
    return { allowed: false, reason: "Add another owner before changing this owner's access" };
  }
  return { allowed: true };
}

export function canRemoveWorkspaceMember(input: {
  actorRole: WorkspaceRole;
  actorUserId: string;
  targetUserId: string;
  targetRole: WorkspaceRole;
  ownerCount: number;
}): MemberAccessDecision {
  if (!canManageWorkspace(input.actorRole)) {
    return { allowed: false, reason: "Only owners and admins can remove members" };
  }
  if (input.actorUserId === input.targetUserId) {
    return { allowed: false, reason: "Leave the workspace from your account instead" };
  }
  if (input.targetRole === "owner" && input.actorRole !== "owner") {
    return { allowed: false, reason: "Only an owner can remove an owner" };
  }
  if (input.targetRole === "owner" && input.ownerCount <= 1) {
    return { allowed: false, reason: "Cannot remove the last owner" };
  }
  return { allowed: true };
}

/**
 * Check if a workspace role can manage the workspace (owner/admin)
 */
export function canManageWorkspace(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Check if a workspace role can create boards
 */
export function canCreateBoards(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin" || role === "member";
}

/**
 * Check if a workspace role can invite members
 */
export function canInviteMembers(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner" || role === "admin";
}

/**
 * Check if a workspace role can delete the workspace
 */
export function canDeleteWorkspace(role: WorkspaceRole | null | undefined): boolean {
  return role === "owner";
}

/**
 * Check if a user can edit board settings
 */
export function canEditBoard(
  workspaceRole: WorkspaceRole | null | undefined,
  boardRole?: BoardRole | null
): boolean {
  if (workspaceRole === "owner" || workspaceRole === "admin") return true;
  if (boardRole === "admin") return true;
  return false;
}

export function canEditBoardSettings(
  workspaceRole: WorkspaceRole | null | undefined,
  createdBy: string,
  userId: string | null | undefined
): boolean {
  if (canManageWorkspace(workspaceRole)) return true;
  return Boolean(userId && createdBy === userId);
}

/**
 * Check if a user can create/edit items in a board
 */
export function canEditItems(
  workspaceRole: WorkspaceRole | null | undefined,
  boardRole?: BoardRole | null
): boolean {
  if (workspaceRole === "owner" || workspaceRole === "admin" || workspaceRole === "member") {
    return true;
  }
  if (boardRole === "admin" || boardRole === "member") return true;
  return false;
}

/**
 * Check if a user can delete items
 */
export function canDeleteItems(
  workspaceRole: WorkspaceRole | null | undefined,
  boardRole?: BoardRole | null
): boolean {
  return canEditItems(workspaceRole, boardRole);
}

/**
 * Check if a user can add comments
 */
export function canAddComments(
  workspaceRole: WorkspaceRole | null | undefined,
  boardRole?: BoardRole | null
): boolean {
  // All roles except viewer can comment
  if (workspaceRole === "viewer") return false;
  if (boardRole === "viewer") return false;
  return workspaceRole !== null || boardRole !== null;
}

/**
 * Get role badge color
 */
export function getRoleBadgeColor(role: WorkspaceRole | BoardRole | null | undefined): string {
  switch (role) {
    case "owner":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
    case "admin":
      return "bg-purple-500/10 text-purple-600 dark:text-purple-400";
    case "member":
      return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
    case "viewer":
      return "bg-gray-500/10 text-gray-600 dark:text-gray-400";
    default:
      return "bg-gray-500/10 text-gray-600 dark:text-gray-400";
  }
}

/**
 * Get role display name
 */
export function getRoleDisplayName(role: WorkspaceRole | BoardRole | null | undefined): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin";
    case "member":
      return "Member";
    case "viewer":
      return "Viewer";
    default:
      return "Unknown";
  }
}

