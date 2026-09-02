"use server";

import { revalidatePath } from "next/cache";
import {
  createView,
  deleteView,
  getBoardViews,
  updateView,
  type ViewConfig,
} from "@/lib/db/views";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./workspaces";
import type { BoardView } from "@/types/database.types";

export async function listBoardViewsAction(
  boardId: string
): Promise<BoardView[]> {
  return getBoardViews(boardId);
}

export async function createViewAction(
  boardId: string,
  name: string,
  config: ViewConfig,
  visibility: "private" | "shared" = "private"
): Promise<ActionResult<{ id: string }>> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 80) {
    return { success: false, error: "View name is required" };
  }

  const result = await createView(boardId, trimmed, config, visibility);
  if (!result.success || !result.data) {
    return { success: false, error: result.error || "Failed to save view" };
  }

  revalidatePath("/", "layout");
  return { success: true, data: { id: result.data.id } };
}

export async function updateViewAction(
  viewId: string,
  updates: {
    name?: string;
    config?: ViewConfig;
    visibility?: "private" | "shared";
  }
): Promise<ActionResult> {
  if (updates.name !== undefined) {
    const trimmed = updates.name.trim();
    if (!trimmed || trimmed.length > 80) {
      return { success: false, error: "View name is required" };
    }
    updates = { ...updates, name: trimmed };
  }

  const result = await updateView(viewId, updates);
  if (!result.success) {
    return { success: false, error: result.error || "Failed to update view" };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteViewAction(viewId: string): Promise<ActionResult> {
  const result = await deleteView(viewId);
  if (!result.success) {
    return { success: false, error: result.error || "Failed to delete view" };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

export async function listWorkspaceViewsAction(workspaceId: string): Promise<
  Array<BoardView & { board_name: string; board_id: string }>
> {
  const supabase = await createClient();

  const { data: boards } = await supabase
    .from("boards")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null);

  if (!boards || boards.length === 0) return [];

  const boardIds = boards.map((board) => board.id);
  const names = new Map(boards.map((board) => [board.id, board.name]));

  const { data: views, error } = await supabase
    .from("board_views")
    .select("*")
    .in("board_id", boardIds)
    .order("updated_at", { ascending: false });

  if (error || !views) return [];

  return views.map((view) => ({
    ...view,
    board_name: names.get(view.board_id) || "Board",
  }));
}
