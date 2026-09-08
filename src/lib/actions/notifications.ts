"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./workspaces";
import type { Notification } from "@/types/database.types";

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(
  notificationId: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", notificationId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Mark all notifications as read
 */
export async function markAllNotificationsAsRead(): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("read_at", null);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/notifications");
  return { success: true };
}

/**
 * Delete a notification
 */
export async function deleteNotification(
  notificationId: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", notificationId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/notifications");
  return { success: true };
}

/**
 * Create a notification (server-side only via admin client)
 */
export async function createNotification(
  notification: Omit<Notification, "id" | "read_at" | "created_at">
): Promise<ActionResult<{ id: string }>> {
  const adminClient = await createAdminClient();

  const { data, error } = await adminClient
    .from("notifications")
    .insert(notification)
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: { id: data.id } };
}

/**
 * Create assignment notification
 */
export async function notifyAssignment(
  itemId: string,
  assigneeId: string,
  assignedById: string
): Promise<void> {
  const adminClient = await createAdminClient();

  // Get item info
  const { data: item } = await adminClient
    .from("board_items")
    .select("name, board_id")
    .eq("id", itemId)
    .single();

  if (!item) return;

  // Get board info
  const { data: board } = await adminClient
    .from("boards")
    .select("id, name, workspace_id")
    .eq("id", item.board_id)
    .single();

  if (!board) return;

  // Get assigner's name
  const { data: assigner } = await adminClient
    .from("profiles")
    .select("full_name")
    .eq("id", assignedById)
    .single();

  await adminClient.from("notifications").insert({
    workspace_id: board.workspace_id,
    user_id: assigneeId,
    type: "assignment",
    payload: {
      itemId,
      itemName: item.name,
      boardId: board.id,
      boardName: board.name,
      assignedBy: assignedById,
      assignedByName: assigner?.full_name || "Someone",
    },
  });

  const { notifyAssignmentEmail } = await import("@/lib/mail/transactional");
  void notifyAssignmentEmail({
    workspaceId: board.workspace_id,
    userId: assigneeId,
    itemId,
    itemName: item.name,
    boardName: board.name,
    boardId: board.id,
    assignedByName: assigner?.full_name || "Someone",
  });
}

/**
 * Create status change notification
 */
export async function notifyStatusChange(
  itemId: string,
  oldStatus: string,
  newStatus: string,
  changedById: string,
  watcherIds: string[]
): Promise<void> {
  if (watcherIds.length === 0) return;

  const adminClient = await createAdminClient();

  // Get item info
  const { data: item } = await adminClient
    .from("board_items")
    .select("name, board_id")
    .eq("id", itemId)
    .single();

  if (!item) return;

  // Get board info
  const { data: board } = await adminClient
    .from("boards")
    .select("id, name, workspace_id")
    .eq("id", item.board_id)
    .single();

  if (!board) return;

  // Get changer's name
  const { data: changer } = await adminClient
    .from("profiles")
    .select("full_name")
    .eq("id", changedById)
    .single();

  const notifications = watcherIds
    .filter((id) => id !== changedById)
    .map((userId) => ({
      workspace_id: board.workspace_id,
      user_id: userId,
      type: "status_change" as const,
      payload: {
        itemId,
        itemName: item.name,
        boardId: board.id,
        boardName: board.name,
        oldStatus,
        newStatus,
        changedBy: changedById,
        changedByName: changer?.full_name || "Someone",
      },
    }));

  if (notifications.length > 0) {
    await adminClient.from("notifications").insert(notifications);
  }
}

