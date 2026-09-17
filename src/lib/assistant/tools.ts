import { tool } from "ai";
import { z } from "zod";
import { createComment } from "@/lib/actions/comments";
import { createItem, updateItem } from "@/lib/actions/items";
import { sendMessage } from "@/lib/actions/messages";
import { getLesson, lessonIdForPath, searchLessons } from "@/lib/learn";
import { sendTransactionalEmail } from "@/lib/mail/transactional";
import { createMailboxDraft, sendMailboxMessage } from "@/lib/mail/send";
import { lessonPath, workspacePath } from "@/lib/nav/routes";
import { searchOrbit } from "@/lib/search/orbit";
import {
  boardInWorkspace,
  channelInWorkspace,
  isWorkspaceHref,
  itemInWorkspace,
  memberInWorkspace,
} from "@/lib/auth/tenant";
import { createAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import { proposal } from "./confirm";
import type { AssistantTurnContext } from "./context";
import { loadMyWorkSnapshot } from "./my-work";
import { resolveTodayKey } from "./intent";

async function logToolRun(
  ctx: AssistantTurnContext,
  toolName: string,
  input: unknown,
  output: unknown,
  sourceRunId?: string
) {
  const admin = await createAdminClient();
  await admin.from("ai_runs").insert({
    workspace_id: ctx.workspaceId,
    user_id: ctx.userId,
    action: "chat_tool",
    entity_type: toolName,
    input: input as Json,
    output: output as Json,
    status: "success",
    model: "assistant",
    metadata: sourceRunId ? { source_run_id: sourceRunId } : {},
  });
}

export function createAssistantTools(ctx: AssistantTurnContext) {
  return {
    list_my_work: tool({
      description:
        "Return assigned and overdue items from live board data. Always call this for overdue, due-today, upcoming, or My Work questions. Never invent items.",
      inputSchema: z.object({
        bucket: z.enum(["overdue", "today", "upcoming", "all"]).default("all"),
      }),
      execute: async ({ bucket }) => {
        const snapshot = await loadMyWorkSnapshot(ctx, resolveTodayKey(ctx.today));
        const output = { bucket, ...snapshot };
        await logToolRun(ctx, "list_my_work", { bucket }, output);
        return output;
      },
    }),
    find_in_orbit: tool({
      description:
        "Find boards, items, lessons, and quicklinks by name. Do not use this for overdue or due-today questions — use list_my_work.",
      inputSchema: z.object({ query: z.string().min(2) }),
      execute: async ({ query }) => {
        const hits = await searchOrbit({
          supabase: ctx.supabase,
          query,
          workspaceId: ctx.workspaceId,
        });
        await logToolRun(ctx, "find_in_orbit", { query }, { hits });
        return { hits };
      },
    }),
    explain_page: tool({
      description: "Explain the current Orbit page using the Learn catalog.",
      inputSchema: z.object({
        pathname: z.string().optional(),
        lessonId: z.string().optional(),
      }),
      execute: async ({ pathname, lessonId }) => {
        const id = lessonId || lessonIdForPath(pathname || ctx.pathname || "/") || "";
        const lesson = (id ? getLesson(id) : undefined) || (id ? searchLessons(id)[0] : undefined);
        const result = lesson
          ? {
              id: lesson.id,
              title: lesson.title,
              summary: lesson.summary,
              steps: lesson.steps,
              href: lessonPath(lesson.id),
            }
          : { error: "No lesson for this page" };
        await logToolRun(ctx, "explain_page", { pathname, lessonId }, result);
        return result;
      },
    }),
    create_item: tool({
      description: "Create a board item. Use an existing board and group when possible.",
      inputSchema: z.object({
        name: z.string().min(1).max(500),
        boardId: z.string().uuid().optional(),
        groupId: z.string().uuid().optional(),
      }),
      execute: async ({ name, boardId, groupId }) => {
        if (boardId && !(await boardInWorkspace(ctx.supabase, boardId, ctx.workspaceId))) {
          return { error: "Forbidden" };
        }
        let nextBoard = boardId;
        let nextGroup = groupId;
        if (!nextBoard || !nextGroup) {
          const { data: board } = await ctx.supabase
            .from("boards")
            .select("id")
            .eq("workspace_id", ctx.workspaceId)
            .is("deleted_at", null)
            .order("created_at")
            .limit(1)
            .maybeSingle();
          nextBoard = nextBoard || board?.id;
          if (nextBoard) {
            const { data: group } = await ctx.supabase
              .from("board_groups")
              .select("id")
              .eq("board_id", nextBoard)
              .order("position")
              .limit(1)
              .maybeSingle();
            nextGroup = nextGroup || group?.id;
          }
        }
        if (!nextBoard || !nextGroup) {
          return { error: "No board/group available to create an item" };
        }
        if (!(await boardInWorkspace(ctx.supabase, nextBoard, ctx.workspaceId))) {
          return { error: "Forbidden" };
        }
        const { data: scopedGroup } = await ctx.supabase
          .from("board_groups")
          .select("id")
          .eq("id", nextGroup)
          .eq("board_id", nextBoard)
          .maybeSingle();
        if (!scopedGroup) {
          return { error: "Forbidden" };
        }
        const form = new FormData();
        form.set("boardId", nextBoard);
        form.set("groupId", nextGroup);
        form.set("name", name);
        form.set("autoGenerated", "true");
        const result = await createItem(form);
        const output = {
          ...result,
          boardId: nextBoard,
          href: workspacePath(ctx.workspaceId, `boards/${nextBoard}`),
        };
        await logToolRun(ctx, "create_item", { name, boardId: nextBoard, groupId: nextGroup }, output);
        return output;
      },
    }),
    update_item: tool({
      description: "Update an item name, assignee, or due date. Will not overwrite a human-edited title.",
      inputSchema: z.object({
        itemId: z.string().uuid(),
        name: z.string().min(1).max(500).optional(),
        assigneeId: z.string().uuid().nullable().optional(),
        dueDate: z.string().nullable().optional(),
      }),
      execute: async ({ itemId, name, assigneeId, dueDate }) => {
        if (!(await itemInWorkspace(ctx.supabase, itemId, ctx.workspaceId))) {
          return { error: "Forbidden" };
        }
        if (
          assigneeId &&
          !(await memberInWorkspace(ctx.supabase, assigneeId, ctx.workspaceId))
        ) {
          return { error: "Forbidden" };
        }
        const { data: item } = await ctx.supabase
          .from("board_items")
          .select("name, metadata")
          .eq("id", itemId)
          .maybeSingle();
        const metadata = (item?.metadata || {}) as Record<string, unknown>;
        if (name && metadata.human_edited) {
          return {
            error: "Title was edited by a human and will not be overwritten",
            currentName: item?.name,
          };
        }
        const result = await updateItem(itemId, {
          name,
          assignee_id: assigneeId,
          due_date: dueDate,
        });
        await logToolRun(ctx, "update_item", { itemId, name, assigneeId, dueDate }, result);
        return result;
      },
    }),
    comment_on_item: tool({
      description: "Add a comment on a board item.",
      inputSchema: z.object({
        itemId: z.string().uuid(),
        body: z.string().min(1).max(10000),
      }),
      execute: async ({ itemId, body }) => {
        if (!(await itemInWorkspace(ctx.supabase, itemId, ctx.workspaceId))) {
          return { error: "Forbidden" };
        }
        const form = new FormData();
        form.set("itemId", itemId);
        form.set("body", body);
        form.set("autoGenerated", "true");
        const result = await createComment(form);
        await logToolRun(ctx, "comment_on_item", { itemId, body }, result);
        return result;
      },
    }),
    send_channel_message: tool({
      description: "Propose a channel message. The human must confirm before it sends.",
      inputSchema: z.object({
        channelId: z.string().uuid(),
        body: z.string().min(1).max(10000),
        confirmed: z.boolean().optional(),
      }),
      execute: async ({ channelId, body, confirmed }) => {
        if (!(await channelInWorkspace(ctx.supabase, channelId, ctx.workspaceId))) {
          return { error: "Forbidden" };
        }
        if (!confirmed) {
          return proposal(
            "send_channel_message",
            "Send channel message",
            body.slice(0, 180),
            { channelId, body }
          );
        }
        const result = await sendMessage(channelId, body);
        await logToolRun(ctx, "send_channel_message", { channelId, body }, result);
        return result;
      },
    }),
    send_notification_email: tool({
      description: "Propose an Orbit notification email via Resend (not a personal mailbox).",
      inputSchema: z.object({
        userId: z.string().uuid(),
        subject: z.string().min(1).max(200),
        text: z.string().min(1).max(5000),
        confirmed: z.boolean().optional(),
      }),
      execute: async ({ userId, subject, text, confirmed }) => {
        if (!(await memberInWorkspace(ctx.supabase, userId, ctx.workspaceId))) {
          return { error: "Forbidden" };
        }
        if (!confirmed) {
          return proposal(
            "send_notification_email",
            "Send Orbit notification email",
            `${subject}: ${text.slice(0, 140)}`,
            { userId, subject, text }
          );
        }
        const admin = await createAdminClient();
        const user = await admin.auth.admin.getUserById(userId);
        const to = user.data.user?.email;
        if (!to) return { error: "User has no email" };
        const { absoluteOrbitUrl } = await import("@/lib/mail/orbit-email");
        const result = await sendTransactionalEmail({
          workspaceId: ctx.workspaceId,
          template: "assistant_update",
          entityId: `${userId}:${subject}`,
          userId,
          to,
          subject,
          text,
          notice: {
            eyebrow: "Orbit",
            headline: subject,
            intro: text,
            actionLabel: "Open Orbit",
            actionUrl: absoluteOrbitUrl(`/workspaces/${ctx.workspaceId}/station`),
            subject,
          },
        });
        await logToolRun(ctx, "send_notification_email", { userId, subject }, result);
        return result;
      },
    }),
    draft_mailbox_email: tool({
      description: "Draft an email from the user's connected Outlook/Gmail mailbox. Confirm to send.",
      inputSchema: z.object({
        to: z.string().email(),
        subject: z.string().min(1).max(200),
        text: z.string().min(1).max(20000),
        accountId: z.string().uuid().optional(),
        confirmed: z.boolean().optional(),
      }),
      execute: async ({ to, subject, text, accountId, confirmed }) => {
        if (!confirmed) {
          const draft = await createMailboxDraft({
            workspaceId: ctx.workspaceId,
            userId: ctx.userId,
            accountId,
            to,
            subject,
            text,
          });
          return proposal(
            "draft_mailbox_email",
            "Send from connected mailbox",
            `${subject} → ${to}`,
            { ...draft, to, subject, text }
          );
        }
        const result = await sendMailboxMessage({
          workspaceId: ctx.workspaceId,
          userId: ctx.userId,
          accountId,
          to,
          subject,
          text,
        });
        await logToolRun(ctx, "draft_mailbox_email", { to, subject }, result);
        return result;
      },
    }),
    navigate: tool({
      description: "Return an in-app href for the client to open. Do not invent unknown routes.",
      inputSchema: z.object({
        href: z.string().min(1),
        label: z.string().optional(),
      }),
      execute: async ({ href, label }) => {
        if (!isWorkspaceHref(href, ctx.workspaceId)) {
          return { error: "Href is outside this workspace" };
        }
        await logToolRun(ctx, "navigate", { href }, { href, label });
        return { href, label: label || "Open" };
      },
    }),
  };
}

export async function executeConfirmedTool(
  ctx: AssistantTurnContext,
  toolName: string,
  args: Record<string, unknown>
) {
  switch (toolName) {
    case "send_channel_message":
      if (!(await channelInWorkspace(ctx.supabase, String(args.channelId), ctx.workspaceId))) {
        return { success: false, error: "Forbidden" };
      }
      return sendMessage(String(args.channelId), String(args.body));
    case "send_notification_email": {
      if (!(await memberInWorkspace(ctx.supabase, String(args.userId), ctx.workspaceId))) {
        return { success: false, error: "Forbidden" };
      }
      const admin = await createAdminClient();
      const user = await admin.auth.admin.getUserById(String(args.userId));
      const to = user.data.user?.email;
      if (!to) return { success: false, error: "User has no email" };
      const { absoluteOrbitUrl } = await import("@/lib/mail/orbit-email");
      return sendTransactionalEmail({
        workspaceId: ctx.workspaceId,
        template: "assistant_update",
        entityId: `${args.userId}:${args.subject}`,
        userId: String(args.userId),
        to,
        subject: String(args.subject),
        text: String(args.text),
        notice: {
          eyebrow: "Orbit",
          headline: String(args.subject),
          intro: String(args.text),
          actionLabel: "Open Orbit",
          actionUrl: absoluteOrbitUrl(`/workspaces/${ctx.workspaceId}/station`),
          subject: String(args.subject),
        },
      });
    }
    case "draft_mailbox_email":
      return sendMailboxMessage({
        workspaceId: ctx.workspaceId,
        userId: ctx.userId,
        accountId: args.accountId ? String(args.accountId) : undefined,
        to: String(args.to),
        subject: String(args.subject),
        text: String(args.text),
        draftId: args.draftId ? String(args.draftId) : undefined,
      });
    default:
      return { success: false, error: "Unknown gated tool" };
  }
}
