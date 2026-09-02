import { createClient } from "@/lib/supabase/server";
import {
  evaluateAutomation,
  executeAutomation,
  type AutomationRule,
} from "@/lib/automations/engine";
import { dispatchWebhookEvent, type WebhookEvent } from "@/lib/db/webhooks";

export type WorkspaceEventType =
  | "item_created"
  | "item_updated"
  | "item_deleted"
  | "cell_updated"
  | "status_changed"
  | "assignee_changed"
  | "due_date_changed"
  | "comment_added";

export interface WorkspaceEvent {
  type: WorkspaceEventType;
  workspaceId?: string;
  boardId?: string;
  itemId?: string;
  userId?: string;
  oldValue?: unknown;
  newValue?: unknown;
}

const WEBHOOK_MAP: Partial<Record<WorkspaceEventType, WebhookEvent>> = {
  item_created: "item.created",
  item_updated: "item.updated",
  item_deleted: "item.deleted",
  status_changed: "status.changed",
  assignee_changed: "assignee.changed",
  due_date_changed: "due_date.changed",
  comment_added: "comment.added",
  cell_updated: "item.updated",
};

function automationEventType(type: WorkspaceEventType): string {
  if (type === "status_changed") return "cell_updated";
  if (type === "comment_added") return "message_created";
  return type;
}

async function resolveWorkspace(event: WorkspaceEvent): Promise<{
  workspaceId: string;
  boardId?: string;
} | null> {
  if (event.workspaceId) {
    return { workspaceId: event.workspaceId, boardId: event.boardId };
  }

  const supabase = await createClient();

  if (event.boardId) {
    const { data: board } = await supabase
      .from("boards")
      .select("workspace_id")
      .eq("id", event.boardId)
      .maybeSingle();
    if (board) return { workspaceId: board.workspace_id, boardId: event.boardId };
  }

  if (event.itemId) {
    const { data: item } = await supabase
      .from("board_items")
      .select("board_id, boards!inner(workspace_id)")
      .eq("id", event.itemId)
      .maybeSingle();
    if (item) {
      const board = item.boards as unknown as { workspace_id: string };
      return { workspaceId: board.workspace_id, boardId: item.board_id };
    }
  }

  return null;
}

/**
 * Fire automations and outbound webhooks after a tenant-checked write.
 * Never throws — secondary work must not fail the primary operation.
 */
export async function dispatchWorkspaceEvent(event: WorkspaceEvent): Promise<void> {
  try {
    const resolved = await resolveWorkspace(event);
    if (!resolved) return;

    const { workspaceId, boardId } = resolved;
    const supabase = await createClient();

    const { data: rules } = await supabase
      .from("automation_rules")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("is_enabled", true);

    for (const rule of rules || []) {
      if (rule.board_id && boardId && rule.board_id !== boardId) continue;

      const automationRule = {
        ...rule,
        trigger: rule.trigger as unknown as AutomationRule["trigger"],
        conditions: (rule.conditions || []) as unknown as AutomationRule["conditions"],
        actions: (rule.actions || []) as unknown as AutomationRule["actions"],
      } as AutomationRule;

      const shouldRun = await evaluateAutomation(automationRule, {
        type: automationEventType(event.type),
        itemId: event.itemId,
        oldValue: event.oldValue,
        newValue: event.newValue,
        userId: event.userId,
      });

      if (shouldRun) {
        await executeAutomation(automationRule, {
          itemId: event.itemId,
          userId: event.userId,
        });
      }
    }

    const webhookEvent = WEBHOOK_MAP[event.type];
    if (webhookEvent) {
      await dispatchWebhookEvent(workspaceId, webhookEvent, {
        itemId: event.itemId,
        boardId,
        type: event.type,
        oldValue: event.oldValue,
        newValue: event.newValue,
        userId: event.userId,
      });
    }
  } catch (error) {
    console.error("[dispatchWorkspaceEvent]", error);
  }
}
