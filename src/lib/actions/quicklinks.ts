"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";

// ============================================================================
// TYPES
// ============================================================================

export interface Quicklink {
  id: string;
  galaxy_id: string;
  label: string;
  url: string;
  emoji: string | null;
  icon_url: string | null;
  color: string | null;
  position: number;
  is_pinned: boolean;
  open_in: "new_tab" | "same_tab";
  signal_key: string | null;
  visit_count: number;
  last_visited_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface QuicklinkGalaxy {
  id: string;
  workspace_id: string;
  user_id: string | null;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  position: number;
  is_shared: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface GalaxyWithLinks extends QuicklinkGalaxy {
  links: Quicklink[];
}

/** Live `quicklinks` columns differ from an older draft (`emoji`/`open_in`/`visit_count`). */
function asQuicklink(row: Record<string, unknown>): Quicklink {
  const icon = (row.icon as string | null) ?? (row.emoji as string | null) ?? null;
  const favicon =
    (row.favicon_url as string | null) ?? (row.icon_url as string | null) ?? null;
  const clicks = Number(row.click_count ?? row.visit_count ?? 0);

  return {
    id: String(row.id),
    galaxy_id: String(row.galaxy_id),
    label: String(row.label),
    url: String(row.url),
    emoji: icon,
    icon_url: favicon,
    color: (row.color as string | null) ?? null,
    position: Number(row.position ?? 0),
    is_pinned: Boolean(row.is_pinned),
    open_in: "new_tab",
    signal_key: (row.badge_source as string | null) ?? (row.signal_key as string | null) ?? null,
    visit_count: Number.isFinite(clicks) ? clicks : 0,
    last_visited_at:
      (row.last_clicked_at as string | null) ?? (row.last_visited_at as string | null) ?? null,
    created_by: String(row.created_by ?? ""),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

// ============================================================================
// GALAXY ACTIONS
// ============================================================================

export async function getGalaxiesWithLinks(workspaceId: string): Promise<GalaxyWithLinks[]> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];
  const { user, supabase } = access;

  // Get galaxies for user (personal) and workspace (shared)
  const { data: galaxies, error: galaxiesError } = await supabase
    .from("quicklink_galaxies")
    .select("*")
    .or(`user_id.eq.${user.id},and(workspace_id.eq.${workspaceId},is_shared.eq.true)`)
    .order("position", { ascending: true });

  if (galaxiesError || !galaxies) {
    console.error("Error fetching galaxies:", galaxiesError);
    return [];
  }

  // Get all quicklinks for these galaxies
  const galaxyIds = galaxies.map(g => g.id);
  
  if (galaxyIds.length === 0) {
    return [];
  }

  const { data: links, error: linksError } = await supabase
    .from("quicklinks")
    .select("*")
    .in("galaxy_id", galaxyIds)
    .order("position", { ascending: true });

  if (linksError) {
    console.error("Error fetching quicklinks:", linksError);
  }

  // Combine galaxies with their links
  return galaxies.map(galaxy => ({
    ...galaxy,
    links: (links || [])
      .filter((link) => link.galaxy_id === galaxy.id)
      .map((link) => asQuicklink(link as Record<string, unknown>)),
  })) as unknown as GalaxyWithLinks[];
}

export async function createGalaxy(
  workspaceId: string,
  name: string,
  icon: string = "🚀",
  color: string = "cyan"
): Promise<{ success: boolean; galaxy?: QuicklinkGalaxy; error?: string }> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };
  const { user, supabase } = access;

  // Get max position
  const { data: maxPosData } = await supabase
    .from("quicklink_galaxies")
    .select("position")
    .eq("user_id", user.id)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (maxPosData?.position || 0) + 1;

  const { data, error } = await supabase
    .from("quicklink_galaxies")
    .insert({
      workspace_id: workspaceId,
      user_id: user.id,
      name,
      icon,
      color,
      position,
      is_shared: false,
      created_by: user.id
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating galaxy:", error);
    return { success: false, error: error.message };
  }

  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  return { success: true, galaxy: data as unknown as QuicklinkGalaxy };
}

export async function updateGalaxy(
  galaxyId: string,
  updates: Partial<Pick<QuicklinkGalaxy, "name" | "icon" | "color" | "description">>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("quicklink_galaxies")
    .update(updates as any)
    .eq("id", galaxyId)
    .eq("user_id", user.id);

  if (error) {
    console.error("Error updating galaxy:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function deleteGalaxy(
  galaxyId: string,
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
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

  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  return { success: true };
}

// ============================================================================
// QUICKLINK ACTIONS
// ============================================================================

export async function createQuicklink(
  galaxyId: string,
  workspaceId: string,
  data: {
    label: string;
    url: string;
    emoji?: string;
    color?: string;
  }
): Promise<{ success: boolean; quicklink?: Quicklink; error?: string }> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };
  const { user, supabase } = access;

  const { data: maxPosData } = await supabase
    .from("quicklinks")
    .select("position")
    .eq("galaxy_id", galaxyId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const position = (maxPosData?.position || 0) + 1;

  let url = data.url.trim();
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `https://${url}`;
  }

  const { data: quicklink, error } = await supabase
    .from("quicklinks")
    .insert({
      galaxy_id: galaxyId,
      label: data.label.trim(),
      url,
      icon: data.emoji || "🔗",
      color: data.color || "cyan",
      position,
      is_pinned: false,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating quicklink:", error);
    return { success: false, error: error.message };
  }

  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  return { success: true, quicklink: asQuicklink(quicklink as Record<string, unknown>) };
}

export async function updateQuicklink(
  linkId: string,
  updates: Partial<Pick<Quicklink, "label" | "url" | "emoji" | "color">>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const payload: {
    label?: string;
    url?: string;
    icon?: string;
    color?: string;
  } = {};

  if (updates.label !== undefined) payload.label = updates.label;
  if (updates.emoji != null) payload.icon = updates.emoji;
  if (updates.color != null) payload.color = updates.color;
  if (updates.url !== undefined) {
    payload.url =
      updates.url.startsWith("http://") || updates.url.startsWith("https://")
        ? updates.url
        : `https://${updates.url}`;
  }

  const { error } = await supabase
    .from("quicklinks")
    .update(payload)
    .eq("id", linkId);

  if (error) {
    console.error("Error updating quicklink:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function deleteQuicklink(
  linkId: string,
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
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

  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  return { success: true };
}

export async function toggleQuicklinkPinned(
  linkId: string,
  isPinned: boolean
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("quicklinks")
    .update({ is_pinned: isPinned })
    .eq("id", linkId);

  if (error) {
    console.error("Error toggling pin:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function trackQuicklinkVisit(linkId: string): Promise<void> {
  const supabase = await createClient();

  await (supabase as any).rpc("track_quicklink_click", { p_link_id: linkId }).catch(() => {
    // Non-critical click tracking
  });
}

// ============================================================================
// PINNED QUICKLINKS (For Dock)
// ============================================================================

export async function getPinnedQuicklinks(workspaceId: string): Promise<Quicklink[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  // Get all galaxies for user
  const { data: galaxies } = await supabase
    .from("quicklink_galaxies")
    .select("id")
    .or(`user_id.eq.${user.id},and(workspace_id.eq.${workspaceId},is_shared.eq.true)`);

  if (!galaxies || galaxies.length === 0) return [];

  const galaxyIds = galaxies.map(g => g.id);

  // Get pinned links
  const { data: links, error } = await supabase
    .from("quicklinks")
    .select("*")
    .in("galaxy_id", galaxyIds)
    .eq("is_pinned", true)
    .order("position", { ascending: true })
    .limit(10);

  if (error) {
    console.error("Error fetching pinned quicklinks:", error);
    return [];
  }

  return (links || []).map((link) => asQuicklink(link as Record<string, unknown>));
}

export async function searchQuicklinks(workspaceId: string, query: string): Promise<Quicklink[]> {
  const user = await getUser();
  if (!user) return [];

  if (!query || query.trim().length === 0) return [];

  const supabase = await createClient();

  // Get all galaxies for user
  const { data: galaxies } = await supabase
    .from("quicklink_galaxies")
    .select("id")
    .or(`user_id.eq.${user.id},and(workspace_id.eq.${workspaceId},is_shared.eq.true)`);

  if (!galaxies || galaxies.length === 0) return [];

  const galaxyIds = galaxies.map(g => g.id);

  // Search links by label (case-insensitive)
  const { data: links, error } = await supabase
    .from("quicklinks")
    .select("*")
    .in("galaxy_id", galaxyIds)
    .ilike("label", `%${query}%`)
    .order("click_count", { ascending: false })
    .limit(10);

  if (error) {
    console.error("Error searching quicklinks:", error);
    return [];
  }

  return (links || []).map((link) => asQuicklink(link as Record<string, unknown>));
}
