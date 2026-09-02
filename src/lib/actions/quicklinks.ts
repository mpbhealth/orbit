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
    links: (links || []).filter(link => link.galaxy_id === galaxy.id)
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
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Get max position
  const { data: maxPosData } = await supabase
    .from("quicklinks")
    .select("position")
    .eq("galaxy_id", galaxyId)
    .order("position", { ascending: false })
    .limit(1)
    .single();

  const position = (maxPosData?.position || 0) + 1;

  // Ensure URL has protocol
  let url = data.url;
  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    url = `https://${url}`;
  }

  const { data: quicklink, error } = await supabase
    .from("quicklinks")
    .insert({
      galaxy_id: galaxyId,
      label: data.label,
      url,
      emoji: data.emoji || "🔗",
      color: data.color || "cyan",
      position,
      is_pinned: false,
      open_in: "new_tab",
      visit_count: 0,
      created_by: user.id
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating quicklink:", error);
    return { success: false, error: error.message };
  }

  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  return { success: true, quicklink: quicklink as unknown as Quicklink };
}

export async function updateQuicklink(
  linkId: string,
  updates: Partial<Pick<Quicklink, "label" | "url" | "emoji" | "color">>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Ensure URL has protocol if provided
  if (updates.url && !updates.url.startsWith("http://") && !updates.url.startsWith("https://")) {
    updates.url = `https://${updates.url}`;
  }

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

  return links as unknown as Quicklink[];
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
    .order("visit_count", { ascending: false })
    .limit(10);

  if (error) {
    console.error("Error searching quicklinks:", error);
    return [];
  }

  return links as unknown as Quicklink[];
}
