"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "./workspaces";
import { htmlToPlainText, sanitizeComposerHtml } from "@/lib/composer/sanitize";
import { notifyMentionEmail } from "@/lib/mail/transactional";
import { dispatchWorkspaceEvent } from "@/lib/events/dispatch";
import { memberInWorkspace, requireWorkspaceMember } from "@/lib/auth/tenant";

// ============================================================================
// VALIDATION SCHEMAS
// ============================================================================

const createChannelSchema = z.object({
  workspaceId: z.string().uuid(),
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(500).optional(),
  type: z.enum(["public", "private"]),
});

const sendMessageSchema = z.object({
  channelId: z.string().uuid(),
  body: z.string().min(1, "Message cannot be empty").max(10000),
  parentMessageId: z.string().uuid().optional(),
});

// ============================================================================
// CHANNEL ACTIONS
// ============================================================================

/**
 * Create a new channel
 */
export async function createChannel(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const result = createChannelSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    name: formData.get("name"),
    description: formData.get("description"),
    type: formData.get("type"),
  });

  if (!result.success) {
    return { success: false, error: result.error.errors[0].message };
  }

  const { workspaceId, name, description, type } = result.data;

  // Create the channel
  const { data, error } = await supabase
    .from("workspace_channels")
    .insert({
      workspace_id: workspaceId,
      name: name.toLowerCase().replace(/\s+/g, "-"),
      description,
      type,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Add creator as channel owner
  await supabase.from("channel_memberships").insert({
    channel_id: data.id,
    user_id: user.id,
    role: "owner",
  });

  revalidatePath("/", "layout");
  return { success: true, data: { id: data.id } };
}

/**
 * Join a channel
 */
export async function joinChannel(channelId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase.from("channel_memberships").insert({
    channel_id: channelId,
    user_id: user.id,
    role: "member",
  });

  if (error) {
    if (error.code === "23505") {
      return { success: false, error: "Already a member of this channel" };
    }
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Leave a channel
 */
export async function leaveChannel(channelId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("channel_memberships")
    .delete()
    .eq("channel_id", channelId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Update channel
 */
export async function updateChannel(
  channelId: string,
  data: {
    name?: string;
    description?: string;
    is_archived?: boolean;
  }
): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("workspace_channels")
    .update(data)
    .eq("id", channelId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

// ============================================================================
// MESSAGE ACTIONS
// ============================================================================

/**
 * Send a message
 */
export async function sendMessage(
  channelId: string,
  body: string,
  parentMessageId?: string,
  extras?: { bodyHtml?: string }
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: channel } = await supabase
    .from("workspace_channels")
    .select("workspace_id")
    .eq("id", channelId)
    .maybeSingle();

  if (!channel) {
    return { success: false, error: "Forbidden" };
  }

  const access = await requireWorkspaceMember(channel.workspace_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const bodyHtml = extras?.bodyHtml ? sanitizeComposerHtml(extras.bodyHtml) : null;
  const plain = (bodyHtml ? htmlToPlainText(bodyHtml) : body).trim();

  if (!plain) {
    return { success: false, error: "Message cannot be empty" };
  }

  const { data, error } = await access.supabase
    .from("channel_messages")
    .insert({
      channel_id: channelId,
      author_id: user.id,
      body: plain,
      body_html: bodyHtml,
      parent_message_id: parentMessageId || null,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Parse mentions and create notifications
  const mentionRegex = /@(\w+)/g;
  const mentions = plain.match(mentionRegex);
  
  if (mentions && mentions.length > 0) {
    const adminClient = await createAdminClient();

    if (channel) {
      // For each mention, try to find the user and create notification
      for (const mention of mentions) {
        const username = mention.substring(1);
        const { data: profile } = await supabase
          .from("profiles")
          .select("id")
          .ilike("full_name", `%${username}%`)
          .limit(1)
          .single();

        if (
          profile &&
          profile.id !== user.id &&
          (await memberInWorkspace(access.supabase, profile.id, channel.workspace_id))
        ) {
          await adminClient.from("notifications").insert({
            workspace_id: channel.workspace_id,
            user_id: profile.id,
            type: "mention",
            payload: {
              channelId,
              messageId: data.id,
              mentionedBy: user.id,
              snippet: plain.substring(0, 100),
            },
          });
          void notifyMentionEmail({
            workspaceId: channel.workspace_id,
            userId: profile.id,
            channelId,
            mentionedByName: "A teammate",
            snippet: plain.substring(0, 180),
          });
        }
      }
    }
  }

  if (channel?.workspace_id) {
    void dispatchWorkspaceEvent({
      type: "item_updated",
      workspaceId: channel.workspace_id,
      userId: user.id,
      newValue: { channelId, messageId: data.id },
    });
  }

  return { success: true, data: { id: data.id } };
}

/**
 * Edit a message
 */
export async function editMessage(
  messageId: string,
  body: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("channel_messages")
    .update({
      body: body.trim(),
      is_edited: true,
    })
    .eq("id", messageId)
    .eq("author_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a message (soft delete)
 */
export async function deleteMessage(messageId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("channel_messages")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", messageId)
    .eq("author_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Add reaction to message
 */
export async function addReaction(
  messageId: string,
  emoji: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  // Get current reactions
  const { data: message } = await supabase
    .from("channel_messages")
    .select("reactions")
    .eq("id", messageId)
    .single();

  if (!message) {
    return { success: false, error: "Message not found" };
  }

  const reactions = (message.reactions || {}) as Record<string, string[]>;
  
  if (!reactions[emoji]) {
    reactions[emoji] = [];
  }
  
  if (!reactions[emoji].includes(user.id)) {
    reactions[emoji].push(user.id);
  }

  const { error } = await supabase
    .from("channel_messages")
    .update({ reactions })
    .eq("id", messageId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Remove reaction from message
 */
export async function removeReaction(
  messageId: string,
  emoji: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  // Get current reactions
  const { data: message } = await supabase
    .from("channel_messages")
    .select("reactions")
    .eq("id", messageId)
    .single();

  if (!message) {
    return { success: false, error: "Message not found" };
  }

  const reactions = (message.reactions || {}) as Record<string, string[]>;
  
  if (reactions[emoji]) {
    reactions[emoji] = reactions[emoji].filter((id) => id !== user.id);
    if (reactions[emoji].length === 0) {
      delete reactions[emoji];
    }
  }

  const { error } = await supabase
    .from("channel_messages")
    .update({ reactions })
    .eq("id", messageId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Pin/unpin a message
 */
export async function togglePinMessage(messageId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: message } = await supabase
    .from("channel_messages")
    .select("is_pinned")
    .eq("id", messageId)
    .single();

  if (!message) {
    return { success: false, error: "Message not found" };
  }

  const { error } = await supabase
    .from("channel_messages")
    .update({ is_pinned: !message.is_pinned })
    .eq("id", messageId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================================================
// PRESENCE ACTIONS
// ============================================================================

/**
 * Update user presence
 */
export async function updatePresence(
  workspaceId: string,
  status: "online" | "away" | "busy" | "offline",
  currentBoardId?: string,
  currentItemId?: string
): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase.from("user_presence").upsert(
    {
      user_id: user.id,
      workspace_id: workspaceId,
      status,
      current_board_id: currentBoardId || null,
      current_item_id: currentItemId || null,
      last_seen_at: new Date().toISOString(),
    },
    {
      onConflict: "user_id",
    }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Mark channel as read
 */
export async function markChannelAsRead(channelId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("channel_memberships")
    .update({ last_read_at: new Date().toISOString() })
    .eq("channel_id", channelId)
    .eq("user_id", user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Convert message to task
 */
export async function convertMessageToTask(
  messageId: string,
  boardId: string,
  groupId: string
): Promise<ActionResult<{ itemId: string }>> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  // Get the message
  const { data: message } = await supabase
    .from("channel_messages")
    .select("body")
    .eq("id", messageId)
    .single();

  if (!message) {
    return { success: false, error: "Message not found" };
  }

  // Get highest position
  const { data: lastItem } = await supabase
    .from("board_items")
    .select("position")
    .eq("group_id", groupId)
    .is("deleted_at", null)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (lastItem?.position ?? -1) + 1;

  // Create the item
  const { data: item, error } = await supabase
    .from("board_items")
    .insert({
      board_id: boardId,
      group_id: groupId,
      name: message.body.substring(0, 200),
      position,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  // Add metadata to message
  await supabase
    .from("channel_messages")
    .update({
      metadata: {
        convertedToTask: true,
        taskId: item.id,
        taskBoardId: boardId,
      },
    })
    .eq("id", messageId);

  revalidatePath("/", "layout");
  return { success: true, data: { itemId: item.id } };
}

