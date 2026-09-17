"use server";

import { createAdminClient, createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";
import {
  defaultConfigForType,
  parseColumnType,
  validateColumnConfig,
} from "@/lib/columns";
import { isBoardColor, isBoardIcon, isBoardVisibility } from "@/lib/boards/appearance";
import { getWorkspaceBoards, restoreBoard, softDeleteBoard } from "@/lib/db/boards";
import { getWorkspaceFolders } from "@/lib/db/folders";
import { requireBoardAccess, requireWorkspaceMember } from "@/lib/auth/tenant";
import { mergeOrderedIds, type NavBoard, type NavFolder } from "@/lib/nav/workspace-tree";

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const optionalUuid = z
  .string()
  .uuid()
  .optional()
  .or(z.literal("").transform(() => undefined));

const boardAppearanceSchema = {
  folderId: optionalUuid,
  visibility: z
    .string()
    .optional()
    .refine((value) => value == null || value === "" || isBoardVisibility(value), "Invalid visibility"),
  color: z
    .string()
    .optional()
    .refine((value) => value == null || value === "" || isBoardColor(value), "Invalid color"),
  icon: z
    .string()
    .optional()
    .refine((value) => value == null || value === "" || isBoardIcon(value), "Invalid icon"),
};

const createBoardSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  workspaceId: z.string().uuid(),
  ...boardAppearanceSchema,
});

const updateBoardSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  ...boardAppearanceSchema,
});

// ============================================================================
// BOARD ACTIONS
// ============================================================================

/**
 * Create a new board
 */
export async function createBoard(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const result = createBoardSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    workspaceId: formData.get("workspaceId"),
    folderId: formData.get("folderId") || undefined,
    visibility: formData.get("visibility") || undefined,
    color: formData.get("color") || undefined,
    icon: formData.get("icon") || undefined,
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { name, description, workspaceId, folderId, visibility, color, icon } = result.data;
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;
  const admin = await createAdminClient();

  if (folderId) {
    const { data: folder } = await supabase
      .from("board_folders")
      .select("id")
      .eq("id", folderId)
      .eq("workspace_id", workspaceId)
      .single();

    if (!folder) {
      return { success: false, error: "Folder not found" };
    }
  }

  const { data: lastBoard } = await admin
    .from("boards")
    .select("position")
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await admin
    .from("boards")
    .insert({
      name,
      description: description || null,
      workspace_id: workspaceId,
      created_by: user.id,
      folder_id: folderId || null,
      visibility: isBoardVisibility(visibility) ? visibility : "workspace",
      color: color || null,
      icon: icon || null,
      position: (lastBoard?.position ?? -1) + 1,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  const { error: groupError } = await admin.from("board_groups").insert({
    board_id: data.id,
    name: "New Group",
    position: 0,
  });
  if (groupError) {
    return { success: false, error: groupError.message };
  }

  revalidatePath(`/workspaces/${workspaceId}/boards`);
  return { success: true, data: { id: data.id } };
}

/**
 * Update a board
 */
export async function updateBoard(
  boardId: string,
  formData: FormData
): Promise<ActionResult> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase } = access;

  const result = updateBoardSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    folderId: formData.get("folderId") || undefined,
    visibility: formData.get("visibility") || undefined,
    color: formData.get("color") || undefined,
    icon: formData.get("icon") || undefined,
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { name, description, folderId, visibility, color, icon } = result.data;

  const { data: board } = await supabase
    .from("boards")
    .select("workspace_id")
    .eq("id", boardId)
    .single();

  if (folderId && board) {
    const { data: folder } = await supabase
      .from("board_folders")
      .select("id")
      .eq("id", folderId)
      .eq("workspace_id", board.workspace_id)
      .single();

    if (!folder) {
      return { success: false, error: "Folder not found" };
    }
  }

  const { error } = await supabase
    .from("boards")
    .update({
      name,
      description: description || null,
      folder_id: folderId || null,
      visibility: isBoardVisibility(visibility) ? visibility : "workspace",
      color: color || null,
      icon: icon || null,
    })
    .eq("id", boardId);

  if (error) {
    return { success: false, error: error.message };
  }

  if (board) {
    revalidatePath(`/workspaces/${board.workspace_id}/boards`);
    revalidatePath(`/workspaces/${board.workspace_id}/boards/${boardId}`);
  }

  return { success: true };
}

/**
 * Soft-delete a board (recycle bin)
 */
export async function deleteBoard(boardId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: board } = await supabase
    .from("boards")
    .select("workspace_id")
    .eq("id", boardId)
    .single();

  const result = await softDeleteBoard(boardId);
  if (!result.success) {
    return { success: false, error: result.error || "Failed to delete board" };
  }

  if (board) {
    revalidatePath(`/workspaces/${board.workspace_id}/boards`);
    revalidatePath(`/workspaces/${board.workspace_id}/recycle-bin`);
  }

  return { success: true };
}

export async function restoreBoardAction(boardId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: board } = await supabase
    .from("boards")
    .select("workspace_id")
    .eq("id", boardId)
    .single();

  const result = await restoreBoard(boardId);
  if (!result.success) {
    return { success: false, error: result.error || "Failed to restore board" };
  }

  if (board) {
    revalidatePath(`/workspaces/${board.workspace_id}/boards`);
    revalidatePath(`/workspaces/${board.workspace_id}/recycle-bin`);
  }

  return { success: true };
}

export async function permanentlyDeleteBoard(boardId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: board } = await supabase
    .from("boards")
    .select("workspace_id")
    .eq("id", boardId)
    .single();

  const { error } = await supabase.from("boards").delete().eq("id", boardId);

  if (error) {
    return { success: false, error: error.message };
  }

  if (board) {
    revalidatePath(`/workspaces/${board.workspace_id}/boards`);
    revalidatePath(`/workspaces/${board.workspace_id}/recycle-bin`);
  }

  return { success: true };
}

export async function duplicateBoardAction(
  boardId: string,
  includeItems = true
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const { data: board } = await supabase
    .from("boards")
    .select("workspace_id, name")
    .eq("id", boardId)
    .single();

  if (!board) {
    return { success: false, error: "Board not found" };
  }

  const { data, error } = await supabase.rpc("duplicate_board", {
    source_id: boardId,
    new_name: `${board.name} (copy)`,
    include_items: includeItems,
  });

  if (error || !data) {
    return { success: false, error: error?.message || "Failed to duplicate board" };
  }

  revalidatePath(`/workspaces/${board.workspace_id}/boards`);
  return { success: true, data: { id: data } };
}

// ============================================================================
// GROUP ACTIONS
// ============================================================================

/**
 * Create a new group
 */
export async function createGroup(
  boardId: string,
  name: string,
  position: number,
  color?: string
): Promise<ActionResult<{ id: string }>> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { data, error } = await access.supabase
    .from("board_groups")
    .insert({
      board_id: boardId,
      name,
      position,
      color: color || null,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true, data: { id: data.id } };
}

/**
 * Update a group
 */
export async function updateGroup(
  groupId: string,
  data: { name?: string; position?: number; color?: string }
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: group } = await supabase
    .from("board_groups")
    .select("board_id")
    .eq("id", groupId)
    .maybeSingle();
  if (!group) {
    return { success: false, error: "Forbidden" };
  }
  const access = await requireBoardAccess(group.board_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("board_groups")
    .update(data)
    .eq("id", groupId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete a group
 */
export async function deleteGroup(groupId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_groups")
    .delete()
    .eq("id", groupId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

// ============================================================================
// COLUMN ACTIONS
// ============================================================================

/**
 * Create a new column
 */
export async function createColumn(
  boardId: string,
  data: {
    key: string;
    name: string;
    type: string;
    config?: Record<string, unknown>;
    position: number;
  }
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const parsedType = parseColumnType(data.type);
  if (!parsedType.ok) {
    return { success: false, error: parsedType.error };
  }

  const name = data.name.trim();
  if (!name || name.length > 100) {
    return { success: false, error: "Column name is required" };
  }

  const configResult = validateColumnConfig(
    parsedType.value,
    data.config && Object.keys(data.config).length > 0
      ? data.config
      : defaultConfigForType(parsedType.value)
  );
  if (!configResult.ok) {
    return { success: false, error: configResult.error };
  }

  const { data: result, error } = await supabase
    .from("board_columns")
    .insert({
      board_id: boardId,
      key: data.key,
      name,
      type: parsedType.value,
      config: configResult.value as Json,
      position: data.position,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true, data: { id: result.id } };
}

/**
 * Update a column
 */
export async function updateColumn(
  columnId: string,
  data: { name?: string; config?: Record<string, unknown>; position?: number }
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const updateData: { name?: string; config?: Json; position?: number } = {};
  if (data.name !== undefined) {
    const name = data.name.trim();
    if (!name || name.length > 100) {
      return { success: false, error: "Column name is required" };
    }
    updateData.name = name;
  }
  if (data.config !== undefined) {
    const { data: column } = await supabase
      .from("board_columns")
      .select("type")
      .eq("id", columnId)
      .single();

    if (!column) {
      return { success: false, error: "Column not found" };
    }

    const parsedType = parseColumnType(column.type);
    if (!parsedType.ok) {
      return { success: false, error: parsedType.error };
    }

    const configResult = validateColumnConfig(parsedType.value, data.config);
    if (!configResult.ok) {
      return { success: false, error: configResult.error };
    }
    updateData.config = configResult.value as Json;
  }
  if (data.position !== undefined) updateData.position = data.position;

  const { error } = await supabase
    .from("board_columns")
    .update(updateData)
    .eq("id", columnId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Persist column order on the board schema
 */
export async function reorderBoardColumns(
  boardId: string,
  columnIds: string[]
): Promise<ActionResult> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const updates = columnIds.map((id, index) =>
    access.supabase.from("board_columns").update({ position: index }).eq("id", id)
  );
  const results = await Promise.all(updates);
  const failed = results.find((result) => result.error);
  if (failed?.error) {
    return { success: false, error: failed.error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete a column
 */
export async function deleteColumn(columnId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_columns")
    .delete()
    .eq("id", columnId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

const reorderWorkspaceBoardsSchema = z.object({
  workspaceId: z.string().uuid(),
  folderId: z.string().uuid().nullable(),
  boardIds: z
    .array(z.string().uuid())
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate boards"),
});

/**
 * Persist sidebar board order for one folder (or unfiled boards).
 */
export async function reorderWorkspaceBoardsAction(
  workspaceId: string,
  boardIds: string[],
  folderId: string | null
): Promise<ActionResult> {
  const parsed = reorderWorkspaceBoardsSchema.safeParse({
    workspaceId,
    boardIds,
    folderId,
  });
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const access = await requireWorkspaceMember(parsed.data.workspaceId, { minRole: "member" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  // Members can organize the shared sidebar, but board UPDATE RLS is owner/admin/creator only.
  const admin = await createAdminClient();
  let siblingQuery = admin
    .from("boards")
    .select("id")
    .eq("workspace_id", parsed.data.workspaceId)
    .is("deleted_at", null);

  siblingQuery = parsed.data.folderId
    ? siblingQuery.eq("folder_id", parsed.data.folderId)
    : siblingQuery.is("folder_id", null);

  const { data: siblings, error: siblingError } = await siblingQuery
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (siblingError) {
    return { success: false, error: siblingError.message };
  }

  const siblingIds = (siblings ?? []).map((row) => row.id);
  if (parsed.data.boardIds.some((id) => !siblingIds.includes(id))) {
    return { success: false, error: "Board is not in this list" };
  }

  const nextIds = mergeOrderedIds(siblingIds, parsed.data.boardIds);
  const results = await Promise.all(
    nextIds.map((id, index) =>
      admin
        .from("boards")
        .update({ position: index })
        .eq("id", id)
        .eq("workspace_id", parsed.data.workspaceId)
    )
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) {
    return { success: false, error: failed.error.message };
  }

  revalidatePath("/", "layout");
  revalidatePath(`/workspaces/${parsed.data.workspaceId}/boards`);
  return { success: true };
}

export async function listWorkspaceNavAction(
  workspaceId: string
): Promise<{ folders: NavFolder[]; boards: NavBoard[] }> {
  const [folders, boards] = await Promise.all([
    getWorkspaceFolders(workspaceId),
    getWorkspaceBoards(workspaceId),
  ]);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let favoriteIds = new Set<string>();
  if (user) {
    const { data: favorites, error } = await supabase
      .from("board_favorites")
      .select("board_id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id);
    if (!error) {
      favoriteIds = new Set((favorites ?? []).map((row) => row.board_id));
    }
  }

  return {
    folders: folders.map((folder) => ({ id: folder.id, name: folder.name })),
    boards: boards.map((board) => ({
      id: board.id,
      name: board.name,
      folder_id: board.folder_id,
      color: board.color,
      icon: board.icon,
      isFavorite: favoriteIds.has(board.id),
      position: board.position,
    })),
  };
}

export async function toggleBoardFavoriteAction(
  workspaceId: string,
  boardId: string,
  favorite: boolean
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { supabase, user } = access;
  if (favorite) {
    const { error } = await supabase.from("board_favorites").upsert({
      user_id: user.id,
      board_id: boardId,
      workspace_id: workspaceId,
    });
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase
      .from("board_favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("board_id", boardId);
    if (error) return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function renameBoardAction(
  boardId: string,
  name: string
): Promise<ActionResult> {
  const parsed = z.string().min(1, "Name is required").max(100).safeParse(name.trim());
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("boards")
    .update({ name: parsed.data })
    .eq("id", boardId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

