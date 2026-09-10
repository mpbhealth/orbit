import { createAdminClient } from "@/lib/supabase/server";
import { syncSoftwareSupportTicket } from "@/lib/support/sync-software-ticket";
import type { Json } from "@/types/database.types";

// ============================================================================
// AUTOMATION ENGINE
// ============================================================================

export interface AutomationTrigger {
  type: "status_change" | "due_approaching" | "item_created" | "assignee_changed" | "message_mention" | "new_attachment";
  config: {
    fromStatus?: string;
    toStatus?: string;
    daysBeforeDue?: number;
    mentionKeyword?: string;
  };
}

export interface AutomationCondition {
  field: string;
  operator: "equals" | "not_equals" | "contains" | "not_contains" | "is_empty" | "is_not_empty";
  value: string;
}

export interface AutomationAction {
  type: "assign_user" | "set_due_date" | "post_comment" | "notify" | "move_group" | "set_column" | "create_subitem" | "send_message";
  config: {
    userId?: string;
    notifyUserIds?: string[];
    daysFromNow?: number;
    comment?: string;
    channelId?: string;
    message?: string;
    groupId?: string;
    columnId?: string;
    columnValue?: string;
    value?: unknown;
    subitemName?: string;
  };
}

export interface AutomationRule {
  id: string;
  workspace_id: string;
  board_id: string | null;
  name: string;
  is_enabled: boolean;
  trigger: AutomationTrigger;
  conditions: AutomationCondition[];
  actions: AutomationAction[];
}

export interface AutomationEvent {
  type: "trigger_matched" | "condition_checked" | "action_executed" | "action_failed" | "run_completed" | "run_failed";
  data: Record<string, any>;
  timestamp: string;
}

/**
 * Evaluate if an automation should run based on event
 */
export async function evaluateAutomation(
  rule: AutomationRule,
  event: {
    type: string;
    itemId?: string;
    oldValue?: any;
    newValue?: any;
    userId?: string;
    channelId?: string;
    messageId?: string;
  }
): Promise<boolean> {
  const { trigger, conditions } = rule;

  // Check trigger match
  switch (trigger.type) {
    case "status_change":
      if (event.type !== "cell_updated") return false;
      if (trigger.config.fromStatus && event.oldValue !== trigger.config.fromStatus) return false;
      if (trigger.config.toStatus && event.newValue !== trigger.config.toStatus) return false;
      break;

    case "item_created":
      if (event.type !== "item_created") return false;
      break;

    case "assignee_changed":
      if (event.type !== "assignee_changed") return false;
      break;

    case "message_mention":
      if (event.type !== "message_created") return false;
      if (trigger.config.mentionKeyword) {
        // Check if keyword is mentioned in message
      }
      break;

    case "due_approaching":
      // Handled by cron
      return false;

    default:
      return false;
  }

  // Check conditions (if any)
  if (conditions && conditions.length > 0) {
    // Fetch item data and check conditions
    const adminClient = await createAdminClient();
    if (event.itemId) {
      const { data: item } = await adminClient
        .from("board_items")
        .select("*, cells:item_cells(*)")
        .eq("id", event.itemId)
        .single();

      if (item) {
        for (const condition of conditions) {
          const cellValue = getCellValue(
            item,
            (condition as AutomationCondition & { columnId?: string }).columnId || condition.field
          );
          if (!evaluateCondition(cellValue, condition.operator, condition.value)) {
            return false;
          }
        }
      }
    }
  }

  return true;
}

/**
 * Execute automation actions
 */
export async function executeAutomation(
  rule: AutomationRule,
  context: {
    itemId?: string;
    userId?: string;
    channelId?: string;
    messageId?: string;
  }
): Promise<{ success: boolean; runId: string; events: AutomationEvent[] }> {
  const adminClient = await createAdminClient();
  const events: AutomationEvent[] = [];

  // Create automation run
  const { data: runData, error: runError } = await adminClient
    .from("automation_runs")
    .insert({
      rule_id: rule.id,
      item_id: context.itemId,
      status: "running",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (runError || !runData) {
    return { success: false, runId: "", events: [] };
  }

  const runId = runData.id;

  try {
    // Execute each action
    for (const action of rule.actions) {
      const actionEvent = await executeAction(action, context, rule.workspace_id);
      events.push(actionEvent);

      // Log event
      await adminClient.from("automation_events").insert({
        run_id: runId,
        event_type: actionEvent.type,
        event_data: actionEvent.data as unknown as Json,
      });

      if (actionEvent.type === "action_failed") {
        throw new Error(actionEvent.data.error);
      }
    }

    // Mark run as success
    await adminClient
      .from("automation_runs")
      .update({
        status: "success",
        finished_at: new Date().toISOString(),
      })
      .eq("id", runId);

    events.push({
      type: "run_completed",
      data: { actionsExecuted: rule.actions.length },
      timestamp: new Date().toISOString(),
    });

    return { success: true, runId, events };
  } catch (error) {
    // Mark run as failed
    await adminClient
      .from("automation_runs")
      .update({
        status: "failed",
        finished_at: new Date().toISOString(),
        error: { message: error instanceof Error ? error.message : "Unknown error" },
      })
      .eq("id", runId);

    events.push({
      type: "run_failed",
      data: { error: error instanceof Error ? error.message : "Unknown error" },
      timestamp: new Date().toISOString(),
    });

    return { success: false, runId, events };
  }
}

/**
 * Execute a single action
 */
async function executeAction(
  action: AutomationAction,
  context: { itemId?: string; userId?: string; channelId?: string; messageId?: string },
  workspaceId: string
): Promise<AutomationEvent> {
  const adminClient = await createAdminClient();
  const timestamp = new Date().toISOString();

  try {
    switch (action.type) {
      case "assign_user":
        if (context.itemId && action.config.userId) {
          const { data: assignedItem } = await adminClient
            .from("board_items")
            .select("board_id")
            .eq("id", context.itemId)
            .maybeSingle();

          await adminClient
            .from("board_items")
            .update({ assignee_id: action.config.userId })
            .eq("id", context.itemId);

          // Create notification
          await adminClient.from("notifications").insert({
            workspace_id: workspaceId,
            user_id: action.config.userId,
            type: "assignment",
            payload: {
              itemId: context.itemId,
              assignedBy: "automation",
            },
          });

          const { dispatchWorkspaceEvent } = await import("@/lib/events/dispatch");
          void dispatchWorkspaceEvent({
            type: "assignee_changed",
            workspaceId,
            boardId: assignedItem?.board_id,
            itemId: context.itemId,
            userId: context.userId,
            newValue: action.config.userId,
          });
          await syncSoftwareSupportTicket(context.itemId);
        }
        return { type: "action_executed", data: { action: "assign_user" }, timestamp };

      case "set_due_date":
        if (context.itemId && action.config.daysFromNow !== undefined) {
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + action.config.daysFromNow);
          await adminClient
            .from("board_items")
            .update({ due_date: dueDate.toISOString().split("T")[0] })
            .eq("id", context.itemId);
        }
        return { type: "action_executed", data: { action: "set_due_date" }, timestamp };

      case "post_comment":
        if (context.itemId && action.config.comment && context.userId) {
          await adminClient.from("item_comments").insert({
            item_id: context.itemId,
            user_id: context.userId,
            body: action.config.comment,
          });
        }
        return { type: "action_executed", data: { action: "post_comment" }, timestamp };

      case "notify":
        const notifyUserId = action.config.userId || action.config.notifyUserIds?.[0];
        if (notifyUserId) {
          await adminClient.from("notifications").insert({
            workspace_id: workspaceId,
            user_id: notifyUserId,
            type: "mention",
            payload: {
              message: action.config.message,
              itemId: context.itemId,
              source: "automation",
            },
          });
        }
        return { type: "action_executed", data: { action: "notify" }, timestamp };

      case "move_group":
        if (context.itemId && action.config.groupId) {
          await adminClient
            .from("board_items")
            .update({ group_id: action.config.groupId })
            .eq("id", context.itemId);
        }
        return { type: "action_executed", data: { action: "move_group" }, timestamp };

      case "set_column":
        const rawValue = action.config.columnValue ?? action.config.value;
        if (context.itemId && action.config.columnId && rawValue != null && rawValue !== "") {
          const cellValue =
            typeof rawValue === "object" && rawValue !== null
              ? rawValue
              : { value: rawValue, optionId: String(rawValue) };
          await adminClient.from("item_cells").upsert(
            {
              item_id: context.itemId,
              column_id: action.config.columnId,
              value: cellValue as Json,
              updated_by: context.userId || "system",
            },
            { onConflict: "item_id,column_id" }
          );
        }
        return { type: "action_executed", data: { action: "set_column" }, timestamp };

      case "create_subitem":
        if (context.itemId && action.config.subitemName) {
          const { data: parent } = await adminClient
            .from("board_items")
            .select("board_id, group_id")
            .eq("id", context.itemId)
            .single();

          if (parent) {
            await adminClient.from("board_items").insert({
              board_id: parent.board_id,
              group_id: parent.group_id,
              parent_id: context.itemId,
              name: action.config.subitemName,
              position: 0,
              created_by: context.userId || "system",
            });
          }
        }
        return { type: "action_executed", data: { action: "create_subitem" }, timestamp };

      case "send_message":
        if (action.config.channelId && action.config.message) {
          await adminClient.from("channel_messages").insert({
            channel_id: action.config.channelId,
            author_id: context.userId || "system",
            body: action.config.message,
          });
        }
        return { type: "action_executed", data: { action: "send_message" }, timestamp };

      default:
        return { type: "action_failed", data: { error: `Unknown action type: ${action.type}` }, timestamp };
    }
  } catch (error) {
    return {
      type: "action_failed",
      data: { action: action.type, error: error instanceof Error ? error.message : "Unknown error" },
      timestamp,
    };
  }
}

/**
 * Get cell value from item
 */
function getCellValue(item: any, field: string): string {
  if (field === "name") return item.name;
  if (field === "assignee_id") return item.assignee_id;
  if (field === "due_date") return item.due_date;
  if (field === "group_id") return item.group_id;

  const cell = item.cells?.find((c: any) => c.column_id === field);
  return cell?.value ?? "";
}

/**
 * Evaluate a condition
 */
function evaluateCondition(value: string, operator: string, expected: string): boolean {
  const normalizedValue = String(value).toLowerCase();
  const normalizedExpected = expected.toLowerCase();

  switch (operator) {
    case "equals":
      return normalizedValue === normalizedExpected;
    case "not_equals":
      return normalizedValue !== normalizedExpected;
    case "contains":
      return normalizedValue.includes(normalizedExpected);
    case "not_contains":
      return !normalizedValue.includes(normalizedExpected);
    case "is_empty":
    case "isEmpty":
      return !value || value === "";
    case "is_not_empty":
    case "isNotEmpty":
      return !!value && value !== "";
    default:
      return true;
  }
}

// ============================================================================
// CRON-BASED AUTOMATIONS
// ============================================================================

/**
 * Process due date approaching automations
 * Should be called by a cron job
 */
export async function processDueApproachingAutomations(): Promise<void> {
  const adminClient = await createAdminClient();

  // Get all enabled rules with due_approaching trigger
  const { data: rules } = await adminClient
    .from("automation_rules")
    .select("*")
    .eq("is_enabled", true)
    .contains("trigger", { type: "due_approaching" });

  if (!rules) return;

  for (const rule of rules) {
    const trigger = rule.trigger as unknown as AutomationTrigger;
    const daysBeforeDue = trigger.config.daysBeforeDue || 1;

    // Find items with due dates approaching
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + daysBeforeDue);
    const targetDateStr = targetDate.toISOString().split("T")[0];

    const query = adminClient
      .from("board_items")
      .select("id, assignee_id")
      .eq("due_date", targetDateStr)
      .is("deleted_at", null);

    if (rule.board_id) {
      query.eq("board_id", rule.board_id);
    }

    const { data: items } = await query;

    if (items) {
      for (const item of items) {
        await executeAutomation(rule as unknown as AutomationRule, {
          itemId: item.id,
          userId: item.assignee_id || undefined,
        });
      }
    }
  }
}

/**
 * Process overdue escalation automations
 * Should be called by a cron job
 */
export async function processOverdueEscalations(): Promise<void> {
  const adminClient = await createAdminClient();

  // Find all overdue items
  const today = new Date().toISOString().split("T")[0];

  const { data: overdueItems } = await adminClient
    .from("board_items")
    .select(`
      id,
      name,
      assignee_id,
      due_date,
      board:boards!inner (
        workspace_id
      )
    `)
    .lt("due_date", today)
    .is("deleted_at", null);

  if (!overdueItems) return;

  // Group by workspace and notify
  const byWorkspace = new Map<string, typeof overdueItems>();

  for (const item of overdueItems) {
    const wsId = (item.board as any).workspace_id;
    if (!byWorkspace.has(wsId)) {
      byWorkspace.set(wsId, []);
    }
    byWorkspace.get(wsId)!.push(item);
  }

  // Create escalation notifications for workspace admins
  for (const [workspaceId, items] of byWorkspace) {
    const { data: admins } = await adminClient
      .from("workspace_memberships")
      .select("user_id")
      .eq("workspace_id", workspaceId)
      .in("role", ["owner", "admin"]);

    if (admins) {
      for (const admin of admins) {
        await adminClient.from("notifications").insert({
          workspace_id: workspaceId,
          user_id: admin.user_id,
          type: "due_soon",
          payload: {
            type: "overdue_escalation",
            itemCount: items.length,
            items: items.slice(0, 5).map((i) => ({ id: i.id, name: i.name })),
          },
        });
      }
    }
  }
}
