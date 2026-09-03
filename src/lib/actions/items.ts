"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";
import { parseColumnType, validateCellValue } from "@/lib/columns";
import { requireBoardAccess, requireItemAccess, requireUser, requireWorkspaceMember } from "@/lib/auth/tenant";
import { dispatchWorkspaceEvent } from "@/lib/events/dispatch";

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
  const result = createItemSchema.safeParse({
    boardId: formData.get("boardId"),
    groupId: formData.get("groupId"),
    name: formData.get("name"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { boardId, groupId, name } = result.data;
  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { user, supabase } = access;
  const admin = await createAdminClient();

  // Get the highest position in the group
  const { data: lastItem } = await supabase
    .from("board_items")
    .select("position")
    .eq("group_id", groupId)
    .is("deleted_at", null)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (lastItem?.position ?? -1) + 1;

  const { data, error } = await admin
    .from("board_items")
    .insert({
      board_id: boardId,
      group_id: groupId,
      name,
      position,
      parent_id: null,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  void dispatchWorkspaceEvent({
    type: "item_created",
    workspaceId: access.workspaceId,
    boardId,
    itemId: data.id,
    userId: user.id,
  });
  return { success: true, data: { id: data.id } };
}

/**
 * Update an item with optimistic concurrency check
 */
export async function updateItem(
  itemId: string,
  data: {
    name?: string;
    group_id?: string;
    position?: number;
    assignee_id?: string | null;
    due_date?: string | null;
    start_date?: string | null;
  },
  expectedVersion?: number
): Promise<ActionResult> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

  // If version is provided, check for conflicts
  if (expectedVersion !== undefined) {
    const { data: currentItem } = await supabase
      .from("board_items")
      .select("version")
      .eq("id", itemId)
      .single();

    if (currentItem && currentItem.version !== expectedVersion) {
      return {
        success: false,
        error: "This item has been modified by another user. Please refresh and try again.",
      };
    }
  }

  const { error } = await supabase
    .from("board_items")
    .update(data)
    .eq("id", itemId)
    .is("deleted_at", null);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  if (data.assignee_id !== undefined) {
    void dispatchWorkspaceEvent({
      type: "assignee_changed",
      workspaceId: access.workspaceId,
      boardId: access.boardId,
      itemId,
      userId: user.id,
      newValue: data.assignee_id,
    });
  } else if (data.due_date !== undefined) {
    void dispatchWorkspaceEvent({
      type: "due_date_changed",
      workspaceId: access.workspaceId,
      boardId: access.boardId,
      itemId,
      userId: user.id,
      newValue: data.due_date,
    });
  } else {
    void dispatchWorkspaceEvent({
      type: "item_updated",
      workspaceId: access.workspaceId,
      boardId: access.boardId,
      itemId,
      userId: user.id,
    });
  }
  return { success: true };
}

/**
 * Soft delete an item
 */
export async function deleteItem(itemId: string): Promise<ActionResult> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const adminClient = await createAdminClient();

  const { error } = await adminClient.rpc("soft_delete_item", { i_id: itemId });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Restore a soft-deleted item
 */
export async function restoreItem(itemId: string): Promise<ActionResult> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const adminClient = await createAdminClient();

  const { error } = await adminClient.rpc("restore_item", { i_id: itemId });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Permanently delete an item (admin only - bypasses soft delete)
 */
export async function permanentlyDeleteItem(itemId: string): Promise<ActionResult> {
  const access = await requireItemAccess(itemId, { minRole: "admin" });
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase } = access;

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
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase } = access;

  // Get current item
  const { data: item } = await supabase
    .from("board_items")
    .select("group_id, position")
    .eq("id", itemId)
    .is("deleted_at", null)
    .single();

  if (!item) {
    return { success: false, error: "Item not found" };
  }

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
 * Update a cell value with optimistic concurrency check
 */
export async function updateCell(
  itemId: string,
  columnId: string,
  value: Json,
  expectedVersion?: number
): Promise<ActionResult> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

  const { data: column } = await supabase
    .from("board_columns")
    .select("type, config")
    .eq("id", columnId)
    .single();

  if (!column) {
    return { success: false, error: "Column not found" };
  }

  const parsedType = parseColumnType(column.type);
  if (!parsedType.ok) {
    return { success: false, error: parsedType.error };
  }

  const config =
    column.config && typeof column.config === "object" && !Array.isArray(column.config)
      ? (column.config as Record<string, unknown>)
      : {};

  const validated = validateCellValue(parsedType.value, value, config);
  if (!validated.ok) {
    return { success: false, error: validated.error };
  }

  // If version is provided, check for conflicts
  if (expectedVersion !== undefined) {
    const { data: currentCell } = await supabase
      .from("item_cells")
      .select("version")
      .eq("item_id", itemId)
      .eq("column_id", columnId)
      .single();

    if (currentCell && currentCell.version !== expectedVersion) {
      return {
        success: false,
        error: "This cell has been modified by another user. Please refresh and try again.",
      };
    }
  }

  // Upsert the cell value
  const { error } = await supabase.from("item_cells").upsert(
    {
      item_id: itemId,
      column_id: columnId,
      value: validated.value,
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
  void dispatchWorkspaceEvent({
    type: parsedType.value === "status" ? "status_changed" : "cell_updated",
    workspaceId: access.workspaceId,
    boardId: access.boardId,
    itemId,
    userId: user.id,
    newValue: validated.value,
  });
  return { success: true };
}

/**
 * Delete a cell value
 */
export async function deleteCell(
  itemId: string,
  columnId: string
): Promise<ActionResult> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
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
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    throw new Error(access.error);
  }

  await access.supabase.from("activity_log").insert({
    workspace_id: workspaceId,
    actor_id: actorId,
    entity_type: entityType,
    entity_id: entityId,
    action,
    diff: diff as unknown as Json,
  });
}

// ============================================================================
// SUBITEM ACTIONS
// ============================================================================

/**
 * Create a subitem under a parent item
 */
export async function createSubitem(
  parentId: string,
  name: string
): Promise<ActionResult<{ id: string }>> {
  const access = await requireItemAccess(parentId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

  // Get parent item details
  const { data: parent, error: parentError } = await supabase
    .from("board_items")
    .select("board_id, group_id")
    .eq("id", parentId)
    .is("deleted_at", null)
    .single();

  if (parentError || !parent) {
    return { success: false, error: "Parent item not found" };
  }

  // Get highest position among subitems
  const { data: lastSubitem } = await supabase
    .from("board_items")
    .select("position")
    .eq("parent_id", parentId)
    .is("deleted_at", null)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (lastSubitem?.position ?? -1) + 1;

  const { data, error } = await supabase
    .from("board_items")
    .insert({
      board_id: parent.board_id,
      group_id: parent.group_id,
      parent_id: parentId,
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
  void dispatchWorkspaceEvent({
    type: "item_created",
    workspaceId: access.workspaceId,
    boardId: parent.board_id,
    itemId: data.id,
    userId: user.id,
  });
  return { success: true, data: { id: data.id } };
}

// ============================================================================
// DEPENDENCY ACTIONS
// ============================================================================

/**
 * Create a dependency between two items
 */
export async function createDependency(
  sourceItemId: string,
  targetItemId: string,
  type: "blocks" | "blocked_by" | "relates_to"
): Promise<ActionResult<{ id: string }>> {
  const sourceAccess = await requireItemAccess(sourceItemId);
  if (!sourceAccess.ok) {
    return { success: false, error: sourceAccess.error };
  }
  const targetAccess = await requireItemAccess(targetItemId);
  if (!targetAccess.ok) {
    return { success: false, error: targetAccess.error };
  }
  const { supabase, user } = sourceAccess;

  const { data, error } = await supabase
    .from("item_dependencies")
    .insert({
      source_item_id: sourceItemId,
      target_item_id: targetItemId,
      type: type === "blocked_by" ? "blocks" : type,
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
 * Delete a dependency
 */
export async function deleteDependency(dependencyId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: dep } = await supabase
    .from("item_dependencies")
    .select("source_item_id")
    .eq("id", dependencyId)
    .maybeSingle();

  if (!dep) {
    return { success: false, error: "Forbidden" };
  }

  const access = await requireItemAccess(dep.source_item_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("item_dependencies")
    .delete()
    .eq("id", dependencyId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

// ============================================================================
// TIME TRACKING ACTIONS
// ============================================================================

/**
 * Start a timer for an item
 */
export async function startTimer(
  itemId: string,
  description?: string
): Promise<ActionResult<{ id: string }>> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

  // Stop any running timer first
  await supabase
    .from("time_entries")
    .update({
      is_running: false,
      ended_at: new Date().toISOString(),
    })
    .eq("user_id", user.id)
    .eq("is_running", true);

  // Start new timer
  const { data, error } = await supabase
    .from("time_entries")
    .insert({
      item_id: itemId,
      user_id: user.id,
      duration_minutes: 0,
      description: description || null,
      started_at: new Date().toISOString(),
      is_running: true,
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
 * Stop the running timer
 */
export async function stopTimer(): Promise<ActionResult> {
  const auth = await requireUser();
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }
  const { supabase, user } = auth;

  // Find running timer
  const { data: runningTimer } = await supabase
    .from("time_entries")
    .select("*")
    .eq("user_id", user.id)
    .eq("is_running", true)
    .single();

  if (!runningTimer) {
    return { success: false, error: "No running timer found" };
  }

  // Calculate duration
  const startedAt = new Date(runningTimer.started_at!);
  const durationMinutes = Math.max(1, Math.ceil((Date.now() - startedAt.getTime()) / 60000));

  const { error } = await supabase
    .from("time_entries")
    .update({
      is_running: false,
      ended_at: new Date().toISOString(),
      duration_minutes: durationMinutes,
    })
    .eq("id", runningTimer.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Log time manually
 */
export async function logTime(
  itemId: string,
  durationMinutes: number,
  description?: string
): Promise<ActionResult<{ id: string }>> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

  if (durationMinutes <= 0) {
    return { success: false, error: "Duration must be positive" };
  }

  const { data, error } = await supabase
    .from("time_entries")
    .insert({
      item_id: itemId,
      user_id: user.id,
      duration_minutes: durationMinutes,
      description: description || null,
      started_at: new Date().toISOString(),
      ended_at: new Date().toISOString(),
      is_running: false,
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
 * Delete a time entry
 */
export async function deleteTimeEntry(entryId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: entry } = await supabase
    .from("time_entries")
    .select("item_id")
    .eq("id", entryId)
    .maybeSingle();

  if (!entry) {
    return { success: false, error: "Forbidden" };
  }

  const access = await requireItemAccess(entry.item_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("time_entries")
    .delete()
    .eq("id", entryId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Update estimated time for an item
 */
export async function updateEstimatedTime(
  itemId: string,
  estimatedMinutes: number | null
): Promise<ActionResult> {
  const access = await requireItemAccess(itemId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("board_items")
    .update({ estimated_minutes: estimatedMinutes })
    .eq("id", itemId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}
