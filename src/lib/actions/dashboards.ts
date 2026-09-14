"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { mapProfilesById } from "@/lib/db/profile-map";

export type WidgetType = 
  | "items_by_status" 
  | "items_by_assignee" 
  | "overdue_count" 
  | "throughput" 
  | "aging" 
  | "recent_activity"
  | "time_logged"
  | "team_workload";

export type WidgetSize = "small" | "medium" | "large";

/**
 * Delete a widget
 */
export async function deleteWidgetAction(widgetId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: widget } = await supabase
    .from("dashboard_widgets")
    .select("id, dashboard_id")
    .eq("id", widgetId)
    .maybeSingle();

  if (!widget) {
    return { success: false, error: "Widget not found" };
  }

  const { data: dashboard } = await supabase
    .from("dashboards")
    .select("workspace_id")
    .eq("id", widget.dashboard_id)
    .maybeSingle();

  if (!dashboard) {
    return { success: false, error: "Dashboard not found" };
  }

  const access = await requireWorkspaceMember(dashboard.workspace_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { error } = await access.supabase
    .from("dashboard_widgets")
    .delete()
    .eq("id", widgetId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Add a widget to a dashboard
 */
export async function addWidgetAction(
  dashboardId: string,
  type: WidgetType,
  config: { boardId?: string } = {},
  size: WidgetSize = "medium"
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();

  const { data: dashboard } = await supabase
    .from("dashboards")
    .select("workspace_id")
    .eq("id", dashboardId)
    .maybeSingle();

  if (!dashboard) {
    return { success: false, error: "Dashboard not found" };
  }

  const access = await requireWorkspaceMember(dashboard.workspace_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  // Get the current max position
  const { data: existingWidgets } = await access.supabase
    .from("dashboard_widgets")
    .select("position")
    .eq("dashboard_id", dashboardId)
    .order("position", { ascending: false })
    .limit(1);

  const position = existingWidgets && existingWidgets.length > 0 
    ? existingWidgets[0].position + 1 
    : 0;

  const { data, error } = await access.supabase
    .from("dashboard_widgets")
    .insert({
      dashboard_id: dashboardId,
      type,
      config: config as unknown as Json,
      position,
      size,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true, data: { id: data.id } };
}

/**
 * Get item counts by status for a workspace
 */
export async function getItemsByStatusAction(
  workspaceId: string,
  boardId?: string
): Promise<Array<{ status: string; count: number }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return [];
  }
  const supabase = access.supabase;

  // Get all boards in workspace
  let boardIds: string[] = [];
  if (boardId) {
    boardIds = [boardId];
  } else {
    const { data: boards } = await supabase
      .from("boards")
      .select("id")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null);
    boardIds = (boards || []).map((b) => b.id);
  }

  if (boardIds.length === 0) {
    return [];
  }

  // Get items with their status cells
  const { data: items } = await supabase
    .from("board_items")
    .select("id, item_cells(column_id, value)")
    .in("board_id", boardIds)
    .is("deleted_at", null);

  // Get status columns
  const { data: columns } = await supabase
    .from("board_columns")
    .select("id, config")
    .in("board_id", boardIds)
    .eq("type", "status");

  // Build status map
  const statusLabels: Record<string, string> = {};
  (columns || []).forEach((col) => {
    const options = (col.config as { options?: Array<{ id: string; label: string }> })?.options || [];
    options.forEach((opt) => {
      statusLabels[opt.id] = opt.label;
    });
  });

  // Count by status
  const counts: Record<string, number> = {};
  (items || []).forEach((item) => {
    const itemCells = (item as unknown as { item_cells: Array<{ value: { optionId?: string } }> }).item_cells;
    const statusCell = itemCells?.[0];
    const statusId = statusCell?.value?.optionId || "unknown";
    const statusLabel = statusLabels[statusId] || statusId;
    counts[statusLabel] = (counts[statusLabel] || 0) + 1;
  });

  return Object.entries(counts).map(([status, count]) => ({ status, count }));
}

/**
 * Get item counts by assignee
 */
export async function getItemsByAssigneeAction(
  workspaceId: string,
  boardId?: string
): Promise<Array<{ assignee: string; assigneeId: string | null; count: number }>> {
  const supabase = await createClient();

  let query = supabase
    .from("board_items")
    .select("assignee_id, boards!inner(workspace_id)")
    .is("deleted_at", null);

  if (boardId) {
    query = query.eq("board_id", boardId);
  } else {
    query = query.eq("boards.workspace_id", workspaceId);
  }

  const { data: items } = await query;

  // Count by assignee
  const counts: Record<string, number> = {};
  (items || []).forEach((item) => {
    const key = item.assignee_id || "unassigned";
    counts[key] = (counts[key] || 0) + 1;
  });

  // Get profile names
  const assigneeIds = Object.keys(counts).filter((id) => id !== "unassigned");
  let profiles: Record<string, string> = {};

  if (assigneeIds.length > 0) {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", assigneeIds);

    profiles = Object.fromEntries(
      (profileData || []).map((p) => [p.id, p.full_name || "Unknown"])
    );
  }

  return Object.entries(counts).map(([id, count]) => ({
    assignee: id === "unassigned" ? "Unassigned" : profiles[id] || "Unknown",
    assigneeId: id === "unassigned" ? null : id,
    count,
  }));
}

/**
 * Get overdue item count
 */
export async function getOverdueCountAction(
  workspaceId: string,
  boardId?: string
): Promise<number> {
  const supabase = await createClient();
  const today = new Date().toISOString().split("T")[0];

  let query = supabase
    .from("board_items")
    .select("id, boards!inner(workspace_id)", { count: "exact", head: true })
    .is("deleted_at", null)
    .lt("due_date", today);

  if (boardId) {
    query = query.eq("board_id", boardId);
  } else {
    query = query.eq("boards.workspace_id", workspaceId);
  }

  const { count } = await query;

  return count || 0;
}

async function loadWorkspaceItems(
  workspaceId: string,
  boardId?: string
): Promise<Array<{ created_at: string }>> {
  const supabase = await createClient();
  let query = supabase
    .from("board_items")
    .select("created_at, boards!inner(workspace_id)")
    .is("deleted_at", null)
    .is("parent_id", null);

  if (boardId) {
    query = query.eq("board_id", boardId);
  } else {
    query = query.eq("boards.workspace_id", workspaceId);
  }

  const { data } = await query;
  return data ?? [];
}

export async function getThroughputAction(
  workspaceId: string,
  boardId?: string
): Promise<Array<{ week: string; count: number }>> {
  const items = await loadWorkspaceItems(workspaceId, boardId);
  const now = new Date();
  const weeks: Array<{ start: Date; label: string; count: number }> = [];
  for (let i = 7; i >= 0; i -= 1) {
    const start = new Date(now);
    start.setDate(start.getDate() - i * 7 - start.getDay());
    start.setHours(0, 0, 0, 0);
    weeks.push({ start, label: start.toISOString().slice(5, 10), count: 0 });
  }

  for (const item of items) {
    const created = new Date(item.created_at);
    const week = weeks.find((entry, index) => {
      const next = weeks[index + 1]?.start.getTime() ?? Number.POSITIVE_INFINITY;
      return created.getTime() >= entry.start.getTime() && created.getTime() < next;
    });
    if (week) week.count += 1;
  }

  return weeks.map((entry) => ({ week: entry.label, count: entry.count }));
}

export async function getAgingAction(
  workspaceId: string,
  boardId?: string
): Promise<Array<{ bucket: string; count: number }>> {
  const items = await loadWorkspaceItems(workspaceId, boardId);
  const now = Date.now();
  const buckets = { "0-7d": 0, "8-30d": 0, "31-90d": 0, "90d+": 0 };
  for (const item of items) {
    const days = Math.floor((now - new Date(item.created_at).getTime()) / 86_400_000);
    if (days <= 7) buckets["0-7d"] += 1;
    else if (days <= 30) buckets["8-30d"] += 1;
    else if (days <= 90) buckets["31-90d"] += 1;
    else buckets["90d+"] += 1;
  }
  return Object.entries(buckets).map(([bucket, count]) => ({ bucket, count }));
}

export async function updateWidgetAction(
  widgetId: string,
  config: { boardId?: string }
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: widget } = await supabase
    .from("dashboard_widgets")
    .select("id, dashboard_id")
    .eq("id", widgetId)
    .maybeSingle();

  if (!widget) {
    return { success: false, error: "Widget not found" };
  }

  const { data: dashboard } = await supabase
    .from("dashboards")
    .select("workspace_id")
    .eq("id", widget.dashboard_id)
    .maybeSingle();

  if (!dashboard) {
    return { success: false, error: "Dashboard not found" };
  }

  const access = await requireWorkspaceMember(dashboard.workspace_id);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const { updateWidget } = await import("@/lib/db/dashboards");
  const result = await updateWidget(widgetId, { config });
  if (!result.success) return { success: false, error: result.error };
  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Get recent activity
 */
export async function getRecentActivityAction(
  workspaceId: string,
  limit: number = 10
): Promise<Array<{
  id: string;
  action: string;
  entityType: string;
  actorName: string;
  createdAt: string;
}>> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("activity_log")
    .select("id, action, entity_type, created_at, actor_id")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(limit);

  const actors = await mapProfilesById(
    supabase,
    (data || []).map((item) => item.actor_id)
  );

  return (data || []).map((item) => ({
    id: item.id,
    action: item.action,
    entityType: item.entity_type,
    actorName: (item.actor_id ? actors.get(item.actor_id)?.full_name : null) || "Unknown",
    createdAt: item.created_at,
  }));
}

