import { createClient } from "@/lib/supabase/server";
import type { BoardColumn, Json } from "@/types/database.types";

/**
 * Get all columns for a board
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
 * Get a single column by ID
 */
export async function getColumn(columnId: string): Promise<BoardColumn | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_columns")
    .select("*")
    .eq("id", columnId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get column by key
 */
export async function getColumnByKey(
  boardId: string,
  key: string
): Promise<BoardColumn | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_columns")
    .select("*")
    .eq("board_id", boardId)
    .eq("key", key)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Create a new column
 */
export async function createColumn(
  boardId: string,
  column: {
    key: string;
    name: string;
    type: BoardColumn["type"];
    config?: Json;
    position: number;
  }
): Promise<BoardColumn | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_columns")
    .insert({
      board_id: boardId,
      ...column,
      config: column.config || {},
    })
    .select()
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Update a column
 */
export async function updateColumn(
  columnId: string,
  updates: Partial<Pick<BoardColumn, "name" | "config" | "position">>
): Promise<BoardColumn | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_columns")
    .update(updates)
    .eq("id", columnId)
    .select()
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Delete a column
 */
export async function deleteColumn(columnId: string): Promise<void> {
  const supabase = await createClient();

  await supabase
    .from("board_columns")
    .delete()
    .eq("id", columnId);
}

/**
 * Reorder columns
 */
export async function reorderColumns(
  boardId: string,
  columnIds: string[]
): Promise<void> {
  const supabase = await createClient();

  // Update each column's position
  const updates = columnIds.map((id, index) =>
    supabase
      .from("board_columns")
      .update({ position: index })
      .eq("id", id)
  );

  await Promise.all(updates);
}

