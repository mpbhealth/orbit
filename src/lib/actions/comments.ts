"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "./workspaces";

const createCommentSchema = z.object({
  itemId: z.string().uuid(),
  body: z.string().min(1, "Comment cannot be empty").max(10000),
});

/**
 * Create a new comment on an item
 */
export async function createComment(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const result = createCommentSchema.safeParse({
    itemId: formData.get("itemId"),
    body: formData.get("body"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { itemId, body } = result.data;

  const { data, error } = await supabase
    .from("item_comments")
    .insert({
      item_id: itemId,
      user_id: user.id,
      body,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Parse @mentions and create notifications
  const mentions = body.match(/@(\w+)/g);
  if (mentions && mentions.length > 0) {
    await createMentionNotifications(itemId, data.id, user.id, mentions);
  }

  revalidatePath("/", "layout");
  return { success: true, data: { id: data.id } };
}

/**
 * Update a comment
 */
export async function updateComment(
  commentId: string,
  body: string
): Promise<ActionResult> {
  const supabase = await createClient();

  if (!body.trim()) {
    return { success: false, error: "Comment cannot be empty" };
  }

  const { error } = await supabase
    .from("item_comments")
    .update({ body })
    .eq("id", commentId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete a comment
 */
export async function deleteComment(commentId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("item_comments")
    .delete()
    .eq("id", commentId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Create notifications for @mentions
 */
async function createMentionNotifications(
  itemId: string,
  commentId: string,
  mentionedBy: string,
  mentions: string[]
): Promise<void> {
  const adminClient = await createAdminClient();

  // Get item and board info
  const { data: item } = await adminClient
    .from("board_items")
    .select("name, board_id")
    .eq("id", itemId)
    .single();

  if (!item) return;

  // Get board info
  const { data: boardData } = await adminClient
    .from("boards")
    .select("id, name, workspace_id")
    .eq("id", item.board_id)
    .single();

  if (!boardData) return;

  // Get mentioner's name
  const { data: mentioner } = await adminClient
    .from("profiles")
    .select("full_name")
    .eq("id", mentionedBy)
    .single();

  const board = boardData;

  // Find mentioned users
  const mentionNames = mentions.map((m) => m.slice(1).toLowerCase());
  
  const { data: users } = await adminClient
    .from("profiles")
    .select("id, full_name")
    .filter("full_name", "ilike", `%${mentionNames.join("%")}%`);

  if (!users || users.length === 0) return;

  // Create notifications
  const notifications = users
    .filter((u) => u.id !== mentionedBy)
    .map((u) => ({
      workspace_id: board.workspace_id,
      user_id: u.id,
      type: "mention" as const,
      payload: {
        itemId,
        itemName: item.name,
        boardId: board.id,
        boardName: board.name,
        mentionedBy,
        mentionedByName: mentioner?.full_name || "Someone",
        commentId,
      },
    }));

  if (notifications.length > 0) {
    await adminClient.from("notifications").insert(notifications);
  }
}

