"use server";

import { requireBoardAccess } from "@/lib/auth/tenant";
import {
  getBoardMemberships,
  getColumnRestrictions,
  removeBoardMembership,
  removeColumnRestriction,
  setColumnRestriction,
  upsertBoardMembership,
} from "@/lib/db/permissions";
import { canEditBoardSettings } from "@/lib/utils/permissions";
import type { BoardColumn, Profile } from "@/types/database.types";

export async function getBoardSettingsContext(boardId: string): Promise<{
  columns: BoardColumn[];
  members: Profile[];
  canManage: boolean;
}> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok || !access.workspaceId) {
    return { columns: [], members: [], canManage: false };
  }

  const [{ data: columns }, { data: memberships }, { data: board }] = await Promise.all([
    access.supabase
      .from("board_columns")
      .select("*")
      .eq("board_id", boardId)
      .order("position"),
    access.supabase
      .from("workspace_memberships")
      .select("user_id, profiles(id, full_name, avatar_url)")
      .eq("workspace_id", access.workspaceId)
      .eq("status", "active"),
    access.supabase.from("boards").select("created_by").eq("id", boardId).maybeSingle(),
  ]);

  const members = (memberships ?? []).flatMap((row) => {
    const profile = row.profiles as unknown as Profile | Profile[] | null;
    if (!profile) return [];
    return Array.isArray(profile) ? profile : [profile];
  });

  return {
    columns: columns ?? [],
    members,
    canManage: canEditBoardSettings(access.role, board?.created_by ?? "", access.user.id),
  };
}

export async function getBoardMembershipsAction(boardId: string) {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) return [];
  return getBoardMemberships(boardId);
}

export async function upsertBoardMembershipAction(
  boardId: string,
  userId: string,
  permissions: {
    role?: "admin" | "member" | "viewer";
    can_edit?: boolean;
    can_comment?: boolean;
    can_view?: boolean;
  }
) {
  const access = await requireBoardAccess(boardId, { minRole: "admin" });
  if (!access.ok) return { success: false, error: access.error };
  return upsertBoardMembership(boardId, userId, permissions);
}

export async function removeBoardMembershipAction(boardId: string, userId: string) {
  const access = await requireBoardAccess(boardId, { minRole: "admin" });
  if (!access.ok) return { success: false, error: access.error };
  return removeBoardMembership(boardId, userId);
}

export async function getColumnRestrictionsAction(boardId: string) {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) return [];
  return getColumnRestrictions(boardId);
}

export async function setColumnRestrictionAction(
  boardId: string,
  columnId: string,
  role: "admin" | "member" | "viewer",
  permissions: { can_view?: boolean; can_edit?: boolean }
) {
  const access = await requireBoardAccess(boardId, { minRole: "admin" });
  if (!access.ok) return { success: false, error: access.error };
  return setColumnRestriction(columnId, role, permissions);
}

export async function removeColumnRestrictionAction(
  boardId: string,
  columnId: string,
  role: "admin" | "member" | "viewer"
) {
  const access = await requireBoardAccess(boardId, { minRole: "admin" });
  if (!access.ok) return { success: false, error: access.error };
  return removeColumnRestriction(columnId, role);
}
