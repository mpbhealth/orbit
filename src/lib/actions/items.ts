"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const createItemSchema = z.object({
  boardId: z.string().uuid(),
  groupId: z.string().uuid(),
  name: z.string().min(1, "Name is required").max(500),
});

// ============================================================================
// ITEM ACTIONS
// ============================================================================

/**
 * Create a new item
 */
export async function createItem(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const result = createItemSchema.safeParse({
    boardId: formData.get("boardId"),
    groupId: formData.get("groupId"),
    name: formData.get("name"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { boardId, groupId, name } = result.data;

  // Get the highest position in the group
  const { data: lastItem } = await supabase
    .from("board_items")
    .select("position")
    .eq("group_id", groupId)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (lastItem?.position ?? -1) + 1;

  const { data, error } = await supabase
    .from("board_items")
    .insert({
      board_id: boardId,
      group_id: groupId,
      name,
      position,
      created_by: user.id,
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
 * Update an item
 */
export async function updateItem(
  itemId: string,
  data: {
    name?: string;
    group_id?: string;
    position?: number;
    assignee_id?: string | null;
    due_date?: string | null;
  }
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_items")
    .update(data)
    .eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete an item
 */
export async function deleteItem(itemId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase.from("board_items").delete().eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Move item to a different group and/or position
 */
export async function moveItem(
  itemId: string,
  targetGroupId: string,
  targetPosition: number
): Promise<ActionResult> {
  const supabase = await createClient();

  // Get current item
  const { data: item } = await supabase
    .from("board_items")
    .select("group_id, position")
    .eq("id", itemId)
    .single();

  if (!item) {
    return { success: false, error: "Item not found" };
  }

  // Update positions of other items in the target group
  await supabase.rpc("reorder_items", {
    p_group_id: targetGroupId,
    p_new_position: targetPosition,
  });

  // Move the item
  const { error } = await supabase
    .from("board_items")
    .update({
      group_id: targetGroupId,
      position: targetPosition,
    })
    .eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

// ============================================================================
// CELL ACTIONS
// ============================================================================

/**
 * Update a cell value
 */
export async function updateCell(
  itemId: string,
  columnId: string,
  value: Json
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  // Upsert the cell value
  const { error } = await supabase.from("item_cells").upsert(
    {
      item_id: itemId,
      column_id: columnId,
      value,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: "item_id,column_id",
    }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete a cell value
 */
export async function deleteCell(
  itemId: string,
  columnId: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("item_cells")
    .delete()
    .eq("item_id", itemId)
    .eq("column_id", columnId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

// ============================================================================
// ACTIVITY LOG
// ============================================================================

/**
 * Log an activity (server-side only via admin client)
 */
export async function logActivity(
  workspaceId: string,
  actorId: string,
  entityType: "item" | "cell" | "comment" | "attachment" | "member" | "board" | "group",
  entityId: string,
  action: "created" | "updated" | "deleted",
  diff: Array<{ field: string; old: unknown; new: unknown }>
): Promise<void> {
  const adminClient = await createAdminClient();

  await adminClient.from("activity_log").insert({
    workspace_id: workspaceId,
    actor_id: actorId,
    entity_type: entityType,
    entity_id: entityId,
    action,
    diff,
  });
}

