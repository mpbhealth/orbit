"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const createBoardSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  workspaceId: z.string().uuid(),
});

const updateBoardSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
});

// ============================================================================
// BOARD ACTIONS
// ============================================================================

/**
 * Create a new board
 */
export async function createBoard(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const result = createBoardSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    workspaceId: formData.get("workspaceId"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { name, description, workspaceId } = result.data;

  const { data, error } = await supabase
    .from("boards")
    .insert({
      name,
      description: description || null,
      workspace_id: workspaceId,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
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
  const supabase = await createClient();

  const result = updateBoardSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { name, description } = result.data;

  const { data: board } = await supabase
    .from("boards")
    .select("workspace_id")
    .eq("id", boardId)
    .single();

  const { error } = await supabase
    .from("boards")
    .update({
      name,
      description: description || null,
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
 * Delete a board
 */
export async function deleteBoard(boardId: string): Promise<ActionResult> {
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
  }

  return { success: true };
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
  position: number
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_groups")
    .insert({
      board_id: boardId,
      name,
      position,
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

  const { error } = await supabase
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

  const { data: result, error } = await supabase
    .from("board_columns")
    .insert({
      board_id: boardId,
      key: data.key,
      name: data.name,
      type: data.type as "text" | "number" | "status" | "date" | "person" | "checkbox" | "tags" | "link",
      config: (data.config || {}) as Json,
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

  const updateData: { name?: string; config?: Json; position?: number } = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.config !== undefined) updateData.config = data.config as Json;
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

