import { createClient } from "@/lib/supabase/server";
import type { Board, BoardGroup, BoardColumn } from "@/types/database.types";
import type { BoardWithGroups } from "@/types/app.types";

/**
 * Get all boards in a workspace
 */
export async function getWorkspaceBoards(workspaceId: string): Promise<Board[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching boards:", error);
    return [];
  }

  return data;
}

/**
 * Get a single board by ID
 */
export async function getBoard(boardId: string): Promise<Board | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("id", boardId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get a board with its groups and columns
 */
export async function getBoardWithGroups(boardId: string): Promise<BoardWithGroups | null> {
  const supabase = await createClient();

  const { data: board, error: boardError } = await supabase
    .from("boards")
    .select("*")
    .eq("id", boardId)
    .single();

  if (boardError || !board) {
    return null;
  }

  const [{ data: groups }, { data: columns }] = await Promise.all([
    supabase
      .from("board_groups")
      .select("*")
      .eq("board_id", boardId)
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
 * Get board groups
 */
export async function getBoardGroups(boardId: string): Promise<BoardGroup[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_groups")
    .select("*")
    .eq("board_id", boardId)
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

