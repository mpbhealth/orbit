import { createClient } from "@/lib/supabase/server";
import type { BoardView, Json } from "@/types/database.types";
import type { ViewConfig } from "@/lib/views/config";

export type {
  BoardDisplay,
  ViewConfig,
  FilterGroup,
  FilterCondition,
  SortConfig,
} from "@/lib/views/config";

export {
  applyFilters,
  applySorts,
  parseViewConfig,
  emptyViewConfig,
  isBoardDisplay,
  boardDisplayPath,
} from "@/lib/views/config";

/**
 * Get all views for a board (own private + shared)
 */
export async function getBoardViews(boardId: string): Promise<BoardView[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_views")
    .select("*")
    .eq("board_id", boardId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching board views:", error);
    return [];
  }

  return data;
}

/**
 * Get a single view by ID
 */
export async function getView(viewId: string): Promise<BoardView | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_views")
    .select("*")
    .eq("id", viewId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Create a new view
 */
export async function createView(
  boardId: string,
  name: string,
  config: ViewConfig,
  visibility: "private" | "shared" = "private"
): Promise<{ success: boolean; data?: BoardView; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data, error } = await supabase
    .from("board_views")
    .insert({
      board_id: boardId,
      name,
      owner_id: user.id,
      visibility,
      config: config as unknown as Json,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data };
}

/**
 * Update a view
 */
export async function updateView(
  viewId: string,
  updates: {
    name?: string;
    config?: ViewConfig;
    visibility?: "private" | "shared";
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const updateData: Record<string, unknown> = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.visibility !== undefined) updateData.visibility = updates.visibility;
  if (updates.config !== undefined) updateData.config = updates.config;

  const { error } = await supabase
    .from("board_views")
    .update(updateData)
    .eq("id", viewId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a view
 */
export async function deleteView(viewId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_views")
    .delete()
    .eq("id", viewId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}
