import { createClient, createAdminClient } from "@/lib/supabase/server";
import { mapProfilesById } from "@/lib/db/profile-map";
import type { Dashboard, DashboardWidget, Json } from "@/types/database.types";

export type WidgetType = 
  | "items_by_status" 
  | "items_by_assignee" 
  | "overdue_count" 
  | "throughput" 
  | "aging" 
  | "recent_activity";

export type WidgetSize = "small" | "medium" | "large";

export interface WidgetConfig {
  boardId?: string;
  statusColumnId?: string;
  dateRange?: "7d" | "30d" | "90d" | "all";
}

// ============================================================================
// DATA ACCESS
// ============================================================================

/**
 * Get all dashboards for a workspace
 */
export async function getWorkspaceDashboards(workspaceId: string): Promise<Dashboard[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dashboards")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching dashboards:", error);
    return [];
  }

  return data;
}

/**
 * Get a dashboard by ID
 */
export async function getDashboard(dashboardId: string): Promise<Dashboard | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dashboards")
    .select("*")
    .eq("id", dashboardId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get the default dashboard for a workspace
 */
export async function getDefaultDashboard(workspaceId: string): Promise<Dashboard | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dashboards")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("is_default", true)
    .single();

  if (error) {
    // Try to get the first dashboard
    const { data: first } = await supabase
      .from("dashboards")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at")
      .limit(1)
      .single();

    return first || null;
  }

  return data;
}

/**
 * Get widgets for a dashboard
 */
export async function getDashboardWidgets(dashboardId: string): Promise<DashboardWidget[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("dashboard_widgets")
    .select("*")
    .eq("dashboard_id", dashboardId)
    .order("position");

  if (error) {
    console.error("Error fetching widgets:", error);
    return [];
  }

  return data;
}

/**
 * Create a new dashboard
 */
export async function createDashboard(
  workspaceId: string,
  name: string,
  isDefault: boolean = false
): Promise<{ success: boolean; data?: Dashboard; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data, error } = await supabase
    .from("dashboards")
    .insert({
      workspace_id: workspaceId,
      name,
      is_default: isDefault,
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
 * Create a default dashboard with widgets
 */
export async function createDefaultDashboard(
  workspaceId: string
): Promise<{ success: boolean; dashboardId?: string; error?: string }> {
  const { requireWorkspaceMember } = await import("@/lib/auth/tenant");
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const adminClient = await createAdminClient();

  const { data, error } = await adminClient.rpc("create_default_dashboard", {
    p_workspace_id: workspaceId,
    p_created_by: access.user.id,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, dashboardId: data };
}

/**
 * Add a widget to a dashboard
 */
export async function addWidget(
  dashboardId: string,
  type: WidgetType,
  config: WidgetConfig = {},
  size: WidgetSize = "medium"
): Promise<{ success: boolean; data?: DashboardWidget; error?: string }> {
  const supabase = await createClient();

  // Get the current max position
  const { data: existingWidgets } = await supabase
    .from("dashboard_widgets")
    .select("position")
    .eq("dashboard_id", dashboardId)
    .order("position", { ascending: false })
    .limit(1);

  const position = existingWidgets && existingWidgets.length > 0 
    ? existingWidgets[0].position + 1 
    : 0;

  const { data, error } = await supabase
    .from("dashboard_widgets")
    .insert({
      dashboard_id: dashboardId,
      type,
      config: config as unknown as Json,
      position,
      size,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data };
}

/**
 * Update a widget
 */
export async function updateWidget(
  widgetId: string,
  updates: {
    type?: WidgetType;
    config?: WidgetConfig;
    position?: number;
    size?: WidgetSize;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  // Cast config to Json for Supabase
  const dbUpdates: Record<string, unknown> = { ...updates };
  if (updates.config) {
    dbUpdates.config = updates.config as unknown as Json;
  }

  const { error } = await supabase
    .from("dashboard_widgets")
    .update(dbUpdates)
    .eq("id", widgetId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a widget
 */
export async function deleteWidget(widgetId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("dashboard_widgets")
    .delete()
    .eq("id", widgetId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a dashboard
 */
export async function deleteDashboard(dashboardId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("dashboards")
    .delete()
    .eq("id", dashboardId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================================================
// ANALYTICS QUERIES
// ============================================================================

/**
 * Get item counts by status for a workspace
 */
export async function getItemsByStatus(
  workspaceId: string,
  boardId?: string
): Promise<Array<{ status: string; count: number }>> {
  const supabase = await createClient();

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
export async function getItemsByAssignee(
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
export async function getOverdueCount(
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

/**
 * Get recent activity
 */
export async function getRecentActivity(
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

