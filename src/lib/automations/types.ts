import type { Json } from "@/types/database.types";

// ============================================================================
// TYPES
// ============================================================================

export type TriggerType = "status_change" | "due_approaching" | "item_created" | "assignee_changed";

export interface AutomationTrigger {
  type: TriggerType;
  config: {
    fromStatus?: string;
    toStatus?: string;
    daysBeforeDue?: number;
  };
}

export type ActionType = "assign_user" | "set_due_date" | "post_comment" | "notify" | "move_group" | "set_column";

export interface AutomationAction {
  type: ActionType;
  config: {
    userId?: string;
    daysFromNow?: number;
    comment?: string;
    groupId?: string;
    columnId?: string;
    columnValue?: string;
    value?: unknown;
    notifyUserIds?: string[];
  };
}

export interface AutomationCondition {
  field?: string;
  columnId?: string;
  operator: "equals" | "not_equals" | "contains" | "not_contains" | "isEmpty" | "isNotEmpty" | "is_empty" | "is_not_empty";
  value: unknown;
}

// ============================================================================
// PARSE FUNCTIONS (Client-safe)
// ============================================================================

/**
 * Parse trigger from JSON
 */
export function parseTrigger(json: Json): AutomationTrigger {
  const parsed = json as Record<string, unknown>;
  return {
    type: parsed.type as TriggerType,
    config: (parsed.config as AutomationTrigger["config"]) || {},
  };
}

/**
 * Parse actions from JSON
 */
export function parseActions(json: Json): AutomationAction[] {
  if (!Array.isArray(json)) return [];
  return json as unknown as AutomationAction[];
}

/**
 * Parse conditions from JSON
 */
export function parseConditions(json: Json): AutomationCondition[] {
  if (!Array.isArray(json)) return [];
  return json as unknown as AutomationCondition[];
}

