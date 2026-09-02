"use server";

import { revalidatePath } from "next/cache";
import {
  createView,
  deleteView,
  getBoardViews,
  getView,
  updateView,
  type ViewConfig,
} from "@/lib/db/views";
import type { ActionResult } from "./workspaces";
import type { BoardView } from "@/types/database.types";
import { requireBoardAccess, requireWorkspaceMember } from "@/lib/auth/tenant";

export async function listBoardViewsAction(
  boardId: string
): Promise<BoardView[]> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) return [];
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

  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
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
  const existing = await getView(viewId);
  if (!existing) {
    return { success: false, error: "View not found" };
  }
  const access = await requireBoardAccess(existing.board_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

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
  const existing = await getView(viewId);
  if (!existing) {
    return { success: false, error: "View not found" };
  }
  const access = await requireBoardAccess(existing.board_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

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
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];
  const supabase = access.supabase;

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
