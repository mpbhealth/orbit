import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { Board, BoardGroup, BoardColumn } from "@/types/database.types";
import type { BoardWithGroups } from "@/types/app.types";

/**
 * Get all boards in a workspace (excludes soft-deleted)
 */
export async function getWorkspaceBoards(workspaceId: string): Promise<Board[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching boards:", error);
    return [];
  }

  return data;
}

/**
 * Get soft-deleted boards for restore functionality (admin only)
 */
export async function getDeletedBoards(workspaceId: string): Promise<Board[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("workspace_id", workspaceId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error) {
    console.error("Error fetching deleted boards:", error);
    return [];
  }

  return data;
}

/**
 * Get a single board by ID (excludes soft-deleted)
 */
export async function getBoard(boardId: string): Promise<Board | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("id", boardId)
    .is("deleted_at", null)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get a board with its groups and columns (excludes soft-deleted)
 */
export async function getBoardWithGroups(boardId: string): Promise<BoardWithGroups | null> {
  const supabase = await createClient();

  const { data: board, error: boardError } = await supabase
    .from("boards")
    .select("*")
    .eq("id", boardId)
    .is("deleted_at", null)
    .single();

  if (boardError || !board) {
    return null;
  }

  const [{ data: groups }, { data: columns }] = await Promise.all([
    supabase
      .from("board_groups")
      .select("*")
      .eq("board_id", boardId)
      .is("deleted_at", null)
      .order("position"),
    supabase
      .from("board_columns")
      .select("*")
      .eq("board_id", boardId)
      .order("position"),
  ]);

  return {
    ...board,
    groups: groups || [],
    columns: columns || [],
  };
}

/**
 * Alias for getBoardWithGroups - gets board with groups and columns
 */
export const getBoardWithDetails = getBoardWithGroups;

/**
 * Get board groups (excludes soft-deleted)
 */
export async function getBoardGroups(boardId: string): Promise<BoardGroup[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_groups")
    .select("*")
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .order("position");

  if (error) {
    return [];
  }

  return data;
}

/**
 * Get board columns
 */
export async function getBoardColumns(boardId: string): Promise<BoardColumn[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_columns")
    .select("*")
    .eq("board_id", boardId)
    .order("position");

  if (error) {
    return [];
  }

  return data;
}

/**
 * Soft delete a board
 */
export async function softDeleteBoard(boardId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("soft_delete_board", { b_id: boardId });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Restore a soft-deleted board
 */
export async function restoreBoard(boardId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("restore_board", { b_id: boardId });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Permanently delete old soft-deleted records (admin only)
 */
export async function purgeDeletedRecords(daysOld: number = 30): Promise<{
  success: boolean;
  error?: string;
  data?: {
    boards_purged: number;
    items_purged: number;
    comments_purged: number;
    attachments_purged: number;
  };
}> {
  const adminClient = await createAdminClient();

  const { data, error } = await adminClient.rpc("purge_deleted_records", { days_old: daysOld });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: data[0] };
}
