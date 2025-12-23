"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";
import { 
  UserStation, 
  QuicklinkGalaxy, 
  Quicklink,
  Broadcast,
  MissionBriefingData,
  StationRole,
  BriefingConfig,
  LayoutConfig,
  RoleTemplate,
} from "@/types/station.types";

// ============================================================================
// STATION ACTIONS
// ============================================================================

/**
 * Get or create user station for a workspace
 */
export async function getOrCreateStation(workspaceId: string): Promise<UserStation | null> {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();

  // Check if station exists
  const { data: existingStation, error: fetchError } = await supabase
    .from("user_stations")
    .select("*")
    .eq("user_id", user.id)
    .eq("workspace_id", workspaceId)
    .single();

  if (existingStation) {
    return existingStation as unknown as UserStation;
  }

  // Create new station
  const { data: newStation, error: createError } = await supabase
    .from("user_stations")
    .insert({
      user_id: user.id,
      workspace_id: workspaceId,
      role_template: "custom",
    })
    .select()
    .single();

  if (createError) {
    console.error("Error creating station:", createError);
    return null;
  }

  return newStation as unknown as UserStation;
}

/**
 * Update station configuration
 */
export async function updateStation(
  stationId: string,
  updates: {
    layout_config?: LayoutConfig;
    briefing_config?: BriefingConfig;
    role_template?: StationRole;
  }
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("user_stations")
    .update(updates as any)
    .eq("id", stationId)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error updating station:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

/**
 * Apply a role template to a station
 */
export async function applyRoleTemplate(
  stationId: string,
  role: StationRole
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Call the database function to apply the template
  // Note: apply_role_template RPC may not be in generated types
  const { error } = await (supabase as any).rpc("apply_role_template", {
    p_station_id: stationId,
    p_role: role,
  });

  if (error) {
    console.error("Error applying role template:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

// ============================================================================
// GALAXY ACTIONS
// ============================================================================

/**
 * Get all galaxies for a user (personal + workspace shared)
 */
export async function getUserGalaxies(workspaceId: string): Promise<QuicklinkGalaxy[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("quicklink_galaxies")
    .select(`
      *,
      quicklinks (*)
    `)
    .or(`user_id.eq.${user.id},and(workspace_id.eq.${workspaceId},visibility.neq.personal)`)
    .order("position", { ascending: true });

  if (error) {
    console.error("Error fetching galaxies:", error);
    return [];
  }

  return data as QuicklinkGalaxy[];
}

/**
 * Create a new galaxy
 */
export async function createGalaxy(
  galaxy: {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    visibility?: "personal" | "team" | "workspace";
    workspace_id?: string;
  }
): Promise<{ success: boolean; galaxy?: QuicklinkGalaxy; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("quicklink_galaxies")
    .insert({
      user_id: galaxy.visibility === "personal" ? user.id : null,
      workspace_id: galaxy.visibility !== "personal" ? galaxy.workspace_id : null,
      name: galaxy.name,
      description: galaxy.description,
      icon: galaxy.icon || "folder",
      color: galaxy.color || "cyan",
      visibility: galaxy.visibility || "personal",
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating galaxy:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true, galaxy: data as QuicklinkGalaxy };
}

/**
 * Update a galaxy
 */
export async function updateGalaxy(
  galaxyId: string,
  updates: Partial<QuicklinkGalaxy>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("quicklink_galaxies")
    .update(updates)
    .eq("id", galaxyId);

  if (error) {
    console.error("Error updating galaxy:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

/**
 * Delete a galaxy
 */
export async function deleteGalaxy(galaxyId: string): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("quicklink_galaxies")
    .delete()
    .eq("id", galaxyId)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error deleting galaxy:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

// ============================================================================
// QUICKLINK ACTIONS
// ============================================================================

/**
 * Create a new quicklink
 */
export async function createQuicklink(
  link: {
    galaxy_id: string;
    label: string;
    url: string;
    description?: string;
    icon?: string;
    is_pinned?: boolean;
  }
): Promise<{ success: boolean; quicklink?: Quicklink; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Get max position
  const { data: maxPosData } = await supabase
    .from("quicklinks")
    .select("position")
    .eq("galaxy_id", link.galaxy_id)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (maxPosData?.position || 0) + 1;

  const { data, error } = await supabase
    .from("quicklinks")
    .insert({
      ...link,
      position,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating quicklink:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true, quicklink: data as Quicklink };
}

/**
 * Update a quicklink
 */
export async function updateQuicklink(
  linkId: string,
  updates: Partial<Quicklink>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("quicklinks")
    .update(updates)
    .eq("id", linkId);

  if (error) {
    console.error("Error updating quicklink:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

/**
 * Delete a quicklink
 */
export async function deleteQuicklink(linkId: string): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("quicklinks")
    .delete()
    .eq("id", linkId);

  if (error) {
    console.error("Error deleting quicklink:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

/**
 * Track quicklink click
 */
export async function trackQuicklinkClick(linkId: string): Promise<void> {
  const supabase = await createClient();

  // Note: track_quicklink_click RPC may not be in generated types
  await (supabase as any).rpc("track_quicklink_click", { p_link_id: linkId });
}

// ============================================================================
// BROADCAST ACTIONS
// ============================================================================

/**
 * Get active broadcasts for a workspace
 */
export async function getActiveBroadcasts(workspaceId: string): Promise<Broadcast[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  const now = new Date().toISOString();

  const { data: broadcasts, error } = await supabase
    .from("broadcasts")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .or(`publish_at.is.null,publish_at.lte.${now}`)
    .or(`expires_at.is.null,expires_at.gte.${now}`)
    .order("priority", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching broadcasts:", error);
    return [];
  }

  // Check acknowledgements
  // Note: broadcast_acknowledgements table may not be in generated types
  const { data: acks } = await (supabase as any)
    .from("broadcast_acknowledgements")
    .select("broadcast_id")
    .eq("user_id", user.id)
    .in("broadcast_id", broadcasts.map(b => b.id));

  const ackedIds = new Set(acks?.map((a: any) => a.broadcast_id) || []);

  return broadcasts.map(b => ({
    ...b,
    is_acknowledged: ackedIds.has(b.id),
  })) as Broadcast[];
}

/**
 * Acknowledge a broadcast
 */
export async function acknowledgeBroadcast(
  broadcastId: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Note: acknowledge_broadcast RPC may not be in generated types
  const { error } = await (supabase as any).rpc("acknowledge_broadcast", {
    p_broadcast_id: broadcastId,
    p_user_id: user.id,
  });

  if (error) {
    console.error("Error acknowledging broadcast:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

/**
 * Create a broadcast (admin only)
 */
export async function createBroadcast(
  broadcast: {
    workspace_id: string;
    title: string;
    body: string;
    priority?: "info" | "warning" | "critical" | "celebration";
    requires_acknowledgement?: boolean;
    acknowledgement_deadline?: string;
    action_url?: string;
    action_label?: string;
    target_roles?: string[];
    publish_at?: string;
    expires_at?: string;
  }
): Promise<{ success: boolean; broadcast?: Broadcast; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("broadcasts")
    .insert({
      ...broadcast,
      status: broadcast.publish_at ? "draft" : "active",
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating broadcast:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true, broadcast: data as Broadcast };
}

/**
 * Update a broadcast (admin only)
 */
export async function updateBroadcast(
  broadcastId: string,
  updates: {
    title?: string;
    body?: string;
    priority?: "info" | "warning" | "critical" | "celebration";
    requires_acknowledgement?: boolean;
    acknowledgement_deadline?: string | null;
    action_url?: string | null;
    action_label?: string | null;
    target_roles?: string[];
    target_user_ids?: string[];
    publish_at?: string | null;
    expires_at?: string | null;
    status?: "draft" | "active" | "expired" | "archived";
  }
): Promise<{ success: boolean; broadcast?: Broadcast; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("broadcasts")
    .update(updates)
    .eq("id", broadcastId)
    .select()
    .single();

  if (error) {
    console.error("Error updating broadcast:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true, broadcast: data as Broadcast };
}

/**
 * Delete a broadcast (admin only)
 */
export async function deleteBroadcast(
  broadcastId: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("broadcasts")
    .delete()
    .eq("id", broadcastId);

  if (error) {
    console.error("Error deleting broadcast:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

/**
 * Get all broadcasts for a workspace (admin view)
 */
export interface BroadcastFilters {
  status?: "draft" | "active" | "expired" | "archived" | "all";
  priority?: "info" | "warning" | "critical" | "celebration";
  search?: string;
}

export async function getAllBroadcasts(
  workspaceId: string,
  filters?: BroadcastFilters
): Promise<Broadcast[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  let query = supabase
    .from("broadcasts")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  if (filters?.priority) {
    query = query.eq("priority", filters.priority);
  }

  const { data: broadcasts, error } = await query;

  if (error) {
    console.error("Error fetching broadcasts:", error);
    return [];
  }

  // Filter by search if provided
  let filteredBroadcasts = broadcasts;
  if (filters?.search) {
    const searchLower = filters.search.toLowerCase();
    filteredBroadcasts = broadcasts.filter(
      (b) =>
        b.title.toLowerCase().includes(searchLower) ||
        b.body.toLowerCase().includes(searchLower)
    );
  }

  return filteredBroadcasts as Broadcast[];
}

/**
 * Get broadcast statistics
 */
export interface BroadcastStats {
  total_views: number;
  total_acknowledgements: number;
  acknowledgement_rate: number;
  pending_acknowledgements: number;
  target_audience_size: number;
}

export async function getBroadcastStats(
  broadcastId: string,
  workspaceId: string
): Promise<BroadcastStats | null> {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();

  // Get the broadcast
  const { data: broadcast, error: broadcastError } = await supabase
    .from("broadcasts")
    .select("*")
    .eq("id", broadcastId)
    .single();

  if (broadcastError || !broadcast) {
    console.error("Error fetching broadcast:", broadcastError);
    return null;
  }

  // Get workspace member count
  const { count: memberCount } = await supabase
    .from("workspace_memberships")
    .select("*", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  // Get acknowledgement count
  // Note: broadcast_acknowledgements table may not be in generated types
  const { count: ackCount } = await (supabase as any)
    .from("broadcast_acknowledgements")
    .select("*", { count: "exact", head: true })
    .eq("broadcast_id", broadcastId);

  const audienceSize = memberCount || 0;
  const acknowledgements = ackCount || 0;

  return {
    total_views: broadcast.view_count || 0,
    total_acknowledgements: acknowledgements,
    acknowledgement_rate: audienceSize > 0 ? (acknowledgements / audienceSize) * 100 : 0,
    pending_acknowledgements: broadcast.requires_acknowledgement 
      ? Math.max(0, audienceSize - acknowledgements) 
      : 0,
    target_audience_size: audienceSize,
  };
}

/**
 * Archive a broadcast
 */
export async function archiveBroadcast(
  broadcastId: string
): Promise<{ success: boolean; error?: string }> {
  return updateBroadcast(broadcastId, { status: "archived" });
}

/**
 * Publish a draft broadcast
 */
export async function publishBroadcast(
  broadcastId: string
): Promise<{ success: boolean; error?: string }> {
  return updateBroadcast(broadcastId, { status: "active", publish_at: null });
}

/**
 * Duplicate a broadcast
 */
export async function duplicateBroadcast(
  broadcastId: string
): Promise<{ success: boolean; broadcast?: Broadcast; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Get the original broadcast
  const { data: original, error: fetchError } = await supabase
    .from("broadcasts")
    .select("*")
    .eq("id", broadcastId)
    .single();

  if (fetchError || !original) {
    return { success: false, error: "Broadcast not found" };
  }

  // Create a copy
  const { data: duplicate, error: createError } = await supabase
    .from("broadcasts")
    .insert({
      workspace_id: original.workspace_id,
      title: `${original.title} (Copy)`,
      body: original.body,
      priority: original.priority,
      target_roles: original.target_roles,
      target_user_ids: original.target_user_ids,
      requires_acknowledgement: original.requires_acknowledgement,
      action_url: original.action_url,
      action_label: original.action_label,
      attachments: original.attachments,
      status: "draft",
      created_by: user.id,
    })
    .select()
    .single();

  if (createError) {
    console.error("Error duplicating broadcast:", createError);
    return { success: false, error: createError.message };
  }

  revalidatePath("/");
  return { success: true, broadcast: duplicate as Broadcast };
}

// ============================================================================
// MISSION BRIEFING
// ============================================================================

/**
 * Generate mission briefing data
 */
export async function generateMissionBriefing(
  workspaceId: string,
  stationId: string
): Promise<MissionBriefingData | null> {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();

  // Get tasks assigned to user
  const { data: tasks } = await supabase
    .from("board_items")
    .select(`
      id,
      name,
      due_date,
      boards!inner (
        name,
        workspace_id
      ),
      item_cells!inner (
        value,
        board_columns!inner (
          key
        )
      )
    `)
    .eq("assignee_id", user.id)
    .eq("boards.workspace_id", workspaceId)
    .is("deleted_at", null)
    .order("due_date", { ascending: true });

  // Get unread notifications (mentions)
  const { data: mentions, count: mentionCount } = await supabase
    .from("notifications")
    .select("*", { count: "exact" })
    .eq("user_id", user.id)
    .eq("workspace_id", workspaceId)
    .is("read_at", null)
    .eq("type", "mention");

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

  // Process tasks
  const taskItems = (tasks || []).map((t: any) => {
    const statusCell = t.item_cells?.find((c: any) => c.board_columns?.key === "status");
    return {
      id: t.id,
      name: t.name,
      board_name: t.boards?.name || t.boards?.[0]?.name || "Unknown Board",
      due_date: t.due_date,
      status: (statusCell?.value as string) || "todo",
    };
  });

  const overdueTasks = taskItems.filter(t => 
    t.due_date && new Date(t.due_date) < today && t.status !== "done"
  );

  const todayTasks = taskItems.filter(t => {
    if (!t.due_date || t.status === "done") return false;
    const dueDate = new Date(t.due_date);
    return dueDate >= today && dueDate < tomorrow;
  });

  // Generate risks
  const risks = overdueTasks.slice(0, 5).map(t => ({
    id: t.id,
    type: "overdue" as const,
    name: t.name,
    reason: `Overdue since ${t.due_date ? new Date(t.due_date).toLocaleDateString() : "unknown"}`,
    severity: "high" as const,
  }));

  // Update station with briefing data
  const briefingData: MissionBriefingData = {
    date: new Date().toISOString(),
    summary: generateAISummary(overdueTasks.length, todayTasks.length, mentionCount || 0),
    tasks: {
      overdue: overdueTasks.length,
      dueToday: todayTasks.length,
      upcoming: taskItems.filter(t => 
        t.due_date && 
        new Date(t.due_date) >= tomorrow && 
        t.status !== "done"
      ).length,
      items: taskItems.slice(0, 10),
    },
    risks: {
      count: risks.length,
      items: risks,
    },
    approvals: {
      count: 0,
      items: [],
    },
    waitingOn: {
      count: 0,
      items: [],
    },
    mentions: {
      unread: mentionCount || 0,
    },
  };

  // Save briefing to station
  await supabase
    .from("user_stations")
    .update({
      last_briefing_at: new Date().toISOString(),
      last_briefing_data: briefingData as any,
    })
    .eq("id", stationId);

  return briefingData;
}

function generateAISummary(overdue: number, today: number, mentions: number): string {
  const parts: string[] = [];

  if (overdue > 0) {
    parts.push(`You have ${overdue} overdue task${overdue > 1 ? "s" : ""} that need attention`);
  }

  if (today > 0) {
    parts.push(`${today} task${today > 1 ? "s" : ""} due today`);
  }

  if (mentions > 0) {
    parts.push(`${mentions} unread mention${mentions > 1 ? "s" : ""}`);
  }

  if (parts.length === 0) {
    return "You're all caught up! No urgent tasks or mentions. A great day to focus on strategic work.";
  }

  return parts.join(". ") + ". Focus on clearing overdue items first for a productive day.";
}

// ============================================================================
// ROLE TEMPLATES
// ============================================================================

/**
 * Check if user has an existing station in the workspace
 */
export async function hasStation(workspaceId: string): Promise<boolean> {
  const user = await getUser();
  if (!user) return false;

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("user_stations")
    .select("id")
    .eq("user_id", user.id)
    .eq("workspace_id", workspaceId)
    .single();

  if (error || !data) {
    return false;
  }

  return true;
}

/**
 * Create a new station from a role template
 */
export async function createStationFromTemplate(
  workspaceId: string,
  templateRole: StationRole
): Promise<{ success: boolean; station?: UserStation; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Get the template configuration
  const { data: template, error: templateError } = await supabase
    .from("role_templates")
    .select("*")
    .eq("role", templateRole)
    .single();

  if (templateError || !template) {
    console.error("Error fetching role template:", templateError);
    return { success: false, error: "Template not found" };
  }

  // Create the station with template configuration
  const { data: station, error: stationError } = await supabase
    .from("user_stations")
    .insert({
      user_id: user.id,
      workspace_id: workspaceId,
      role_template: templateRole,
      layout_config: template.default_layout,
      briefing_config: (template as any).default_briefing || {},
    })
    .select()
    .single();

  if (stationError) {
    console.error("Error creating station:", stationError);
    return { success: false, error: stationError.message };
  }

  // Create default galaxies from template if any
  if (template.default_galaxies && Array.isArray(template.default_galaxies)) {
    for (const galaxy of template.default_galaxies as { name: string; icon?: string; color?: string }[]) {
      await supabase
        .from("quicklink_galaxies")
        .insert({
          user_id: user.id,
          workspace_id: workspaceId,
          name: galaxy.name,
          icon: galaxy.icon || "folder",
          color: galaxy.color || "cyan",
          visibility: "personal",
          created_by: user.id,
        });
    }
  }

  revalidatePath("/");
  return { success: true, station: station as unknown as UserStation };
}

/**
 * Get all role templates
 */
export async function getRoleTemplates(): Promise<RoleTemplate[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("role_templates")
    .select("*")
    .order("role");

  if (error) {
    console.error("Error fetching role templates:", error);
    return [];
  }

  return data as unknown as RoleTemplate[];
}
