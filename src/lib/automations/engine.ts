import { createAdminClient } from "@/lib/supabase/server";
import {
  type AutomationTrigger,
  type AutomationAction,
  type AutomationCondition,
  parseTrigger,
  parseActions,
  parseConditions,
  createAutomationRun,
  updateAutomationRun,
} from "@/lib/db/automations";
import type { AutomationRule, BoardItem, Json } from "@/types/database.types";

export interface TriggerEvent {
  type: AutomationTrigger["type"];
  itemId: string;
  boardId: string;
  workspaceId: string;
  oldValue?: unknown;
  newValue?: unknown;
}

/**
 * Evaluate and execute automations for a trigger event
 */
export async function evaluateAutomations(event: TriggerEvent): Promise<void> {
  const adminClient = await createAdminClient();

  // Find matching automation rules
  const { data: rules, error } = await adminClient
    .from("automation_rules")
    .select("*")
    .eq("workspace_id", event.workspaceId)
    .eq("is_enabled", true)
    .or(`board_id.eq.${event.boardId},board_id.is.null`);

  if (error || !rules) {
    console.error("Error fetching automation rules:", error);
    return;
  }

  // Filter rules by trigger type
  const matchingRules = rules.filter((rule) => {
    const trigger = parseTrigger(rule.trigger);
    return trigger.type === event.type && matchesTriggerConfig(trigger, event);
  });

  // Execute each matching rule
  for (const rule of matchingRules) {
    await executeRule(rule, event);
  }
}

/**
 * Check if an event matches the trigger configuration
 */
function matchesTriggerConfig(trigger: AutomationTrigger, event: TriggerEvent): boolean {
  switch (trigger.type) {
    case "status_change":
      if (trigger.config.fromStatus && trigger.config.fromStatus !== event.oldValue) {
        return false;
      }
      if (trigger.config.toStatus && trigger.config.toStatus !== event.newValue) {
        return false;
      }
      return true;

    case "item_created":
    case "assignee_changed":
      return true;

    case "due_approaching":
      // This is handled by the cron job, not real-time events
      return false;

    default:
      return false;
  }
}

/**
 * Execute a single automation rule
 */
async function executeRule(rule: AutomationRule, event: TriggerEvent): Promise<void> {
  const adminClient = await createAdminClient();
  
  // Create a run record
  const runResult = await createAutomationRun(rule.id, event.itemId);
  if (!runResult.success || !runResult.runId) {
    console.error("Failed to create automation run:", runResult.error);
    return;
  }

  const runId = runResult.runId;

  try {
    // Update status to running
    await updateAutomationRun(runId, "running");

    // Get the item
    const { data: item } = await adminClient
      .from("board_items")
      .select("*, item_cells(*)")
      .eq("id", event.itemId)
      .single();

    if (!item) {
      await updateAutomationRun(runId, "failed", "Item not found");
      return;
    }

    // Check conditions
    const conditions = parseConditions(rule.conditions);
    if (conditions.length > 0 && !checkConditions(item, conditions)) {
      await updateAutomationRun(runId, "success"); // Conditions not met, but not an error
      return;
    }

    // Execute actions
    const actions = parseActions(rule.actions);
    for (const action of actions) {
      await executeAction(action, item, event.workspaceId);
    }

    await updateAutomationRun(runId, "success");
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    await updateAutomationRun(runId, "failed", errorMessage);
    console.error("Automation execution failed:", error);
  }
}

/**
 * Check if an item meets all conditions
 */
function checkConditions(
  item: BoardItem & { item_cells: Array<{ column_id: string; value: Json }> },
  conditions: AutomationCondition[]
): boolean {
  for (const condition of conditions) {
    const cell = item.item_cells.find((c) => c.column_id === condition.columnId);
    const cellValue = cell?.value;

    switch (condition.operator) {
      case "equals":
        if (cellValue !== condition.value) return false;
        break;
      case "not_equals":
        if (cellValue === condition.value) return false;
        break;
      case "contains":
        if (!String(cellValue).includes(String(condition.value))) return false;
        break;
      case "isEmpty":
        if (cellValue !== null && cellValue !== undefined && cellValue !== "") return false;
        break;
      case "isNotEmpty":
        if (cellValue === null || cellValue === undefined || cellValue === "") return false;
        break;
    }
  }
  return true;
}

/**
 * Execute a single action
 */
async function executeAction(
  action: AutomationAction,
  item: BoardItem,
  workspaceId: string
): Promise<void> {
  const adminClient = await createAdminClient();

  switch (action.type) {
    case "assign_user":
      if (action.config.userId) {
        await adminClient
          .from("board_items")
          .update({ assignee_id: action.config.userId })
          .eq("id", item.id);
      }
      break;

    case "set_due_date":
      if (action.config.daysFromNow !== undefined) {
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + action.config.daysFromNow);
        await adminClient
          .from("board_items")
          .update({ due_date: dueDate.toISOString().split("T")[0] })
          .eq("id", item.id);
      }
      break;

    case "post_comment":
      if (action.config.comment) {
        // Get a system user or the rule creator
        await adminClient.from("item_comments").insert({
          item_id: item.id,
          user_id: item.created_by, // Use item creator as fallback
          body: action.config.comment,
        });
      }
      break;

    case "notify":
      if (action.config.notifyUserIds && action.config.notifyUserIds.length > 0) {
        const notifications = action.config.notifyUserIds.map((userId) => ({
          workspace_id: workspaceId,
          user_id: userId,
          type: "mention" as const,
          payload: {
            itemId: item.id,
            itemName: item.name,
            message: "Automation notification",
          },
        }));
        await adminClient.from("notifications").insert(notifications);
      }
      break;

    case "move_group":
      if (action.config.groupId) {
        await adminClient
          .from("board_items")
          .update({ group_id: action.config.groupId })
          .eq("id", item.id);
      }
      break;

    case "set_column":
      if (action.config.columnId && action.config.value !== undefined) {
        await adminClient.from("item_cells").upsert(
          {
            item_id: item.id,
            column_id: action.config.columnId,
            value: action.config.value as Json,
            updated_by: item.created_by,
          },
          { onConflict: "item_id,column_id" }
        );
      }
      break;
  }
}

/**
 * Check for due date approaching items (called by cron)
 */
export async function checkDueDateAutomations(): Promise<void> {
  const adminClient = await createAdminClient();

  // Find all enabled due_approaching rules
  const { data: rules, error } = await adminClient
    .from("automation_rules")
    .select("*")
    .eq("is_enabled", true);

  if (error || !rules) {
    console.error("Error fetching automation rules:", error);
    return;
  }

  const dueDateRules = rules.filter((rule) => {
    const trigger = parseTrigger(rule.trigger);
    return trigger.type === "due_approaching";
  });

  for (const rule of dueDateRules) {
    const trigger = parseTrigger(rule.trigger);
    const daysBeforeDue = trigger.config.daysBeforeDue || 1;

    // Calculate the target date
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + daysBeforeDue);
    const targetDateStr = targetDate.toISOString().split("T")[0];

    // Find items with matching due date
    let query = adminClient
      .from("board_items")
      .select("*")
      .eq("due_date", targetDateStr)
      .is("deleted_at", null);

    if (rule.board_id) {
      query = query.eq("board_id", rule.board_id);
    }

    const { data: items } = await query;

    if (items) {
      for (const item of items) {
        // Get workspace_id from board
        const { data: board } = await adminClient
          .from("boards")
          .select("workspace_id")
          .eq("id", item.board_id)
          .single();

        if (board) {
          await executeRule(rule, {
            type: "due_approaching",
            itemId: item.id,
            boardId: item.board_id,
            workspaceId: board.workspace_id,
          });
        }
      }
    }
  }
}

