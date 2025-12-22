import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { AutomationRule, AutomationRun, Json } from "@/types/database.types";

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
    value?: unknown;
    notifyUserIds?: string[];
  };
}

export interface AutomationCondition {
  columnId: string;
  operator: "equals" | "not_equals" | "contains" | "isEmpty" | "isNotEmpty";
  value: unknown;
}

// ============================================================================
// DATA ACCESS
// ============================================================================

/**
 * Get all automation rules for a workspace
 */
export async function getWorkspaceAutomations(workspaceId: string): Promise<AutomationRule[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("automation_rules")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching automations:", error);
    return [];
  }

  return data;
}

/**
 * Get automation rules for a specific board
 */
export async function getBoardAutomations(boardId: string): Promise<AutomationRule[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("automation_rules")
    .select("*")
    .eq("board_id", boardId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching board automations:", error);
    return [];
  }

  return data;
}

/**
 * Get a single automation rule
 */
export async function getAutomation(automationId: string): Promise<AutomationRule | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("automation_rules")
    .select("*")
    .eq("id", automationId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Create a new automation rule
 */
export async function createAutomation(
  workspaceId: string,
  boardId: string | null,
  name: string,
  trigger: AutomationTrigger,
  actions: AutomationAction[],
  conditions: AutomationCondition[] = []
): Promise<{ success: boolean; data?: AutomationRule; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data, error } = await supabase
    .from("automation_rules")
    .insert({
      workspace_id: workspaceId,
      board_id: boardId,
      name,
      trigger: trigger as unknown as Json,
      actions: actions as unknown as Json,
      conditions: conditions as unknown as Json,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data };
}

/**
 * Update an automation rule
 */
export async function updateAutomation(
  automationId: string,
  updates: {
    name?: string;
    is_enabled?: boolean;
    trigger?: AutomationTrigger;
    actions?: AutomationAction[];
    conditions?: AutomationCondition[];
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const updateData: Record<string, unknown> = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.is_enabled !== undefined) updateData.is_enabled = updates.is_enabled;
  if (updates.trigger !== undefined) updateData.trigger = updates.trigger;
  if (updates.actions !== undefined) updateData.actions = updates.actions;
  if (updates.conditions !== undefined) updateData.conditions = updates.conditions;

  const { error } = await supabase
    .from("automation_rules")
    .update(updateData)
    .eq("id", automationId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete an automation rule
 */
export async function deleteAutomation(automationId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("automation_rules")
    .delete()
    .eq("id", automationId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Get automation runs for a rule
 */
export async function getAutomationRuns(
  ruleId: string,
  limit: number = 50
): Promise<AutomationRun[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("automation_runs")
    .select("*")
    .eq("rule_id", ruleId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Error fetching automation runs:", error);
    return [];
  }

  return data;
}

/**
 * Create an automation run (admin only)
 */
export async function createAutomationRun(
  ruleId: string,
  itemId: string | null
): Promise<{ success: boolean; runId?: string; error?: string }> {
  const adminClient = await createAdminClient();

  const { data, error } = await adminClient
    .from("automation_runs")
    .insert({
      rule_id: ruleId,
      item_id: itemId,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, runId: data.id };
}

/**
 * Update an automation run status (admin only)
 */
export async function updateAutomationRun(
  runId: string,
  status: "running" | "success" | "failed",
  error?: string
): Promise<{ success: boolean; error?: string }> {
  const adminClient = await createAdminClient();

  const updateData: Record<string, unknown> = {
    status,
    finished_at: status !== "running" ? new Date().toISOString() : null,
  };

  if (error) {
    updateData.error = { message: error };
  }

  const { error: dbError } = await adminClient
    .from("automation_runs")
    .update(updateData)
    .eq("id", runId);

  if (dbError) {
    return { success: false, error: dbError.message };
  }

  return { success: true };
}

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

