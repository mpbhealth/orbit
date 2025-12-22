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
    return existingStation as UserStation;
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

  return newStation as UserStation;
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
    .update(updates)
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
  const { error } = await supabase.rpc("apply_role_template", {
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

  await supabase.rpc("track_quicklink_click", { p_link_id: linkId });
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
  const { data: acks } = await supabase
    .from("broadcast_acknowledgements")
    .select("broadcast_id")
    .eq("user_id", user.id)
    .in("broadcast_id", broadcasts.map(b => b.id));

  const ackedIds = new Set(acks?.map(a => a.broadcast_id) || []);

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

  const { error } = await supabase.rpc("acknowledge_broadcast", {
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
  const taskItems = (tasks || []).map((t: { id: string; name: string; due_date: string | null; boards: { name: string }; item_cells: { value: unknown; board_columns: { key: string } }[] }) => {
    const statusCell = t.item_cells?.find((c: { board_columns: { key: string } }) => c.board_columns?.key === "status");
    return {
      id: t.id,
      name: t.name,
      board_name: (t.boards as { name: string })?.name || "Unknown Board",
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
      last_briefing_data: briefingData,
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

  return data as RoleTemplate[];
}
