import { createClient } from "@/lib/supabase/server";
import { mapProfilesById } from "@/lib/db/profile-map";
import type { BoardMembership, ColumnRestriction } from "@/types/database.types";

// ============================================================================
// BOARD PERMISSIONS
// ============================================================================

/**
 * Get board memberships for a board
 */
export async function getBoardMemberships(boardId: string): Promise<Array<BoardMembership & { profile?: { full_name: string | null } }>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_memberships")
    .select("*")
    .eq("board_id", boardId);

  if (error) {
    console.error("Error fetching board memberships:", error);
    return [];
  }

  const profiles = await mapProfilesById(
    supabase,
    data.map((membership) => membership.user_id)
  );

  return data.map((membership) => ({
    ...membership,
    profile: profiles.get(membership.user_id),
  }));
}

/**
 * Create or update a board membership with permissions
 */
export async function upsertBoardMembership(
  boardId: string,
  userId: string,
  permissions: {
    role?: "admin" | "member" | "viewer";
    can_edit?: boolean;
    can_comment?: boolean;
    can_view?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase.from("board_memberships").upsert(
    {
      board_id: boardId,
      user_id: userId,
      role: permissions.role || "member",
      can_edit: permissions.can_edit ?? true,
      can_comment: permissions.can_comment ?? true,
      can_view: permissions.can_view ?? true,
    },
    {
      onConflict: "board_id,user_id",
    }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Remove a board membership
 */
export async function removeBoardMembership(
  boardId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_memberships")
    .delete()
    .eq("board_id", boardId)
    .eq("user_id", userId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================================================
// COLUMN RESTRICTIONS
// ============================================================================

/**
 * Get column restrictions for a board
 */
export async function getColumnRestrictions(
  boardId: string
): Promise<Array<ColumnRestriction & { column_name?: string }>> {
  const supabase = await createClient();

  // First get all columns for this board
  const { data: columns } = await supabase
    .from("board_columns")
    .select("id, name")
    .eq("board_id", boardId);

  if (!columns || columns.length === 0) {
    return [];
  }

  const columnIds = columns.map((c) => c.id);
  const columnNameMap = Object.fromEntries(columns.map((c) => [c.id, c.name]));

  const { data: restrictions, error } = await supabase
    .from("column_restrictions")
    .select("*")
    .in("column_id", columnIds);

  if (error) {
    console.error("Error fetching column restrictions:", error);
    return [];
  }

  return (restrictions || []).map((r) => ({
    ...r,
    column_name: columnNameMap[r.column_id],
  }));
}

/**
 * Get restrictions for a specific column
 */
export async function getColumnRestrictionsForColumn(
  columnId: string
): Promise<ColumnRestriction[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("column_restrictions")
    .select("*")
    .eq("column_id", columnId);

  if (error) {
    console.error("Error fetching column restrictions:", error);
    return [];
  }

  return data || [];
}

/**
 * Set column restriction for a role
 */
export async function setColumnRestriction(
  columnId: string,
  role: "admin" | "member" | "viewer",
  permissions: {
    can_view?: boolean;
    can_edit?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase.from("column_restrictions").upsert(
    {
      column_id: columnId,
      role,
      can_view: permissions.can_view ?? true,
      can_edit: permissions.can_edit ?? true,
    },
    {
      onConflict: "column_id,role",
    }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Remove column restriction for a role
 */
export async function removeColumnRestriction(
  columnId: string,
  role: "admin" | "member" | "viewer"
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("column_restrictions")
    .delete()
    .eq("column_id", columnId)
    .eq("role", role);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Clear all restrictions for a column
 */
export async function clearColumnRestrictions(
  columnId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("column_restrictions")
    .delete()
    .eq("column_id", columnId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================================================
// PERMISSION CHECK HELPERS (CLIENT-SIDE)
// ============================================================================

export interface UserBoardPermissions {
  canView: boolean;
  canEdit: boolean;
  canComment: boolean;
  canManage: boolean;
}

/**
 * Calculate effective permissions for a user on a board
 * This is a client-side helper that mirrors the DB functions
 */
export function calculateBoardPermissions(
  workspaceRole: "owner" | "admin" | "member" | "viewer",
  boardMembership?: {
    role: "admin" | "member" | "viewer";
    can_edit: boolean;
    can_comment: boolean;
    can_view: boolean;
  }
): UserBoardPermissions {
  // Owners and admins have full permissions
  if (workspaceRole === "owner" || workspaceRole === "admin") {
    return {
      canView: true,
      canEdit: true,
      canComment: true,
      canManage: true,
    };
  }

  // If there's a board-level override, use it
  if (boardMembership) {
    return {
      canView: boardMembership.can_view,
      canEdit: boardMembership.can_edit,
      canComment: boardMembership.can_comment,
      canManage: boardMembership.role === "admin",
    };
  }

  // Default permissions based on workspace role
  switch (workspaceRole) {
    case "member":
      return {
        canView: true,
        canEdit: true,
        canComment: true,
        canManage: false,
      };
    case "viewer":
      return {
        canView: true,
        canEdit: false,
        canComment: true,
        canManage: false,
      };
    default:
      return {
        canView: false,
        canEdit: false,
        canComment: false,
        canManage: false,
      };
  }
}

