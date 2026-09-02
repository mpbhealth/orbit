"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./workspaces";
import type { AutomationTrigger, AutomationAction, AutomationCondition } from "@/lib/automations/types";
import type { Json, AutomationRun } from "@/types/database.types";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { auditServerAction } from "@/lib/utils/audit-log";

/**
 * Create a new automation rule
 */
export async function createAutomationAction(
  workspaceId: string,
  boardId: string | null,
  name: string,
  trigger: AutomationTrigger,
  actions: AutomationAction[],
  conditions: AutomationCondition[] = []
): Promise<ActionResult<{ id: string }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const { supabase, user } = access;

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
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  await auditServerAction("automation.create", user.id, {
    workspace_id: workspaceId,
    entity_type: "automation",
    entity_id: data.id,
    metadata: { name },
  });
  return { success: true, data: { id: data.id } };
}

/**
 * Update an automation rule
 */
export async function updateAutomationAction(
  automationId: string,
  updates: {
    name?: string;
    is_enabled?: boolean;
    trigger?: AutomationTrigger;
    actions?: AutomationAction[];
    conditions?: AutomationCondition[];
  }
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: rule } = await supabase
    .from("automation_rules")
    .select("workspace_id")
    .eq("id", automationId)
    .maybeSingle();

  if (!rule) {
    return { success: false, error: "Forbidden" };
  }

  const access = await requireWorkspaceMember(rule.workspace_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const updateData: Record<string, unknown> = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.is_enabled !== undefined) updateData.is_enabled = updates.is_enabled;
  if (updates.trigger !== undefined) updateData.trigger = updates.trigger;
  if (updates.actions !== undefined) updateData.actions = updates.actions;
  if (updates.conditions !== undefined) updateData.conditions = updates.conditions;

  const { error } = await access.supabase
    .from("automation_rules")
    .update(updateData)
    .eq("id", automationId);

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("automation.update", access.user.id, {
    workspace_id: rule.workspace_id,
    entity_type: "automation",
    entity_id: automationId,
  });

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Delete an automation rule
 */
export async function deleteAutomationAction(
  automationId: string
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: rule } = await supabase
    .from("automation_rules")
    .select("workspace_id")
    .eq("id", automationId)
    .maybeSingle();

  if (!rule) {
    return { success: false, error: "Forbidden" };
  }

  const access = await requireWorkspaceMember(rule.workspace_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("automation_rules")
    .delete()
    .eq("id", automationId);

  if (error) {
    return { success: false, error: error.message };
  }

  await auditServerAction("automation.delete", access.user.id, {
    workspace_id: rule.workspace_id,
    entity_type: "automation",
    entity_id: automationId,
  });

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Get automation runs for a rule
 */
export async function getAutomationRunsAction(
  ruleId: string,
  limit: number = 50
): Promise<AutomationRun[]> {
  const supabase = await createClient();
  const { data: rule } = await supabase
    .from("automation_rules")
    .select("workspace_id")
    .eq("id", ruleId)
    .maybeSingle();

  if (!rule) return [];

  const access = await requireWorkspaceMember(rule.workspace_id);
  if (!access.ok) return [];

  const { data, error } = await access.supabase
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

