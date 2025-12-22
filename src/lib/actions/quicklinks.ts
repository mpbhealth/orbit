"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { 
  QuicklinkGalaxy, 
  Quicklink,
  QuicklinkOpenBehavior 
} from "@/types/database.types";

// ============================================================================
// GALAXY ACTIONS
// ============================================================================

/**
 * Get all galaxies for the current user in a workspace
 */
export async function getGalaxies(workspaceId: string): Promise<QuicklinkGalaxy[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return [];
  
  const { data, error } = await supabase
    .from("quicklink_galaxies")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("owner_id", user.id)
    .order("position", { ascending: true });
  
  if (error) {
    console.error("Error fetching galaxies:", error);
    return [];
  }
  
  return data || [];
}

/**
 * Get all galaxies with their quicklinks
 */
export async function getGalaxiesWithLinks(workspaceId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return [];
  
  const { data: galaxies, error: galaxiesError } = await supabase
    .from("quicklink_galaxies")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("owner_id", user.id)
    .order("position", { ascending: true });
  
  if (galaxiesError) {
    console.error("Error fetching galaxies:", galaxiesError);
    return [];
  }
  
  if (!galaxies || galaxies.length === 0) return [];
  
  const { data: links, error: linksError } = await supabase
    .from("quicklinks")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("owner_id", user.id)
    .order("position", { ascending: true });
  
  if (linksError) {
    console.error("Error fetching quicklinks:", linksError);
    return galaxies.map((g) => ({ ...g, links: [] }));
  }
  
  // Group links by galaxy
  return galaxies.map((galaxy) => ({
    ...galaxy,
    links: (links || []).filter((link) => link.galaxy_id === galaxy.id),
  }));
}

/**
 * Create a new galaxy
 */
export async function createGalaxy(
  workspaceId: string,
  name: string,
  icon?: string,
  color?: string
): Promise<{ success: boolean; galaxy?: QuicklinkGalaxy; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }
  
  // Get the next position
  const { count } = await supabase
    .from("quicklink_galaxies")
    .select("*", { count: "exact", head: true })
    .eq("workspace_id", workspaceId)
    .eq("owner_id", user.id);
  
  const { data, error } = await supabase
    .from("quicklink_galaxies")
    .insert({
      workspace_id: workspaceId,
      owner_id: user.id,
      name,
      icon,
      color,
      position: count || 0,
    })
    .select()
    .single();
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  
  return { success: true, galaxy: data };
}

/**
 * Update a galaxy
 */
export async function updateGalaxy(
  galaxyId: string,
  updates: Partial<Pick<QuicklinkGalaxy, "name" | "icon" | "color" | "is_collapsed">>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from("quicklink_galaxies")
    .update(updates)
    .eq("id", galaxyId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
}

/**
 * Reorder galaxies
 */
export async function reorderGalaxies(
  updates: { id: string; position: number }[]
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const results = await Promise.all(
    updates.map(({ id, position }) =>
      supabase
        .from("quicklink_galaxies")
        .update({ position })
        .eq("id", id)
    )
  );
  
  const errors = results.filter((r) => r.error);
  if (errors.length > 0) {
    return { success: false, error: "Failed to reorder galaxies" };
  }
  
  return { success: true };
}

/**
 * Delete a galaxy (and all its quicklinks)
 */
export async function deleteGalaxy(
  galaxyId: string,
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from("quicklink_galaxies")
    .delete()
    .eq("id", galaxyId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  
  return { success: true };
}

// ============================================================================
// QUICKLINK ACTIONS
// ============================================================================

/**
 * Get all quicklinks for a galaxy
 */
export async function getQuicklinks(galaxyId: string): Promise<Quicklink[]> {
  const supabase = await createClient();
  
  const { data, error } = await supabase
    .from("quicklinks")
    .select("*")
    .eq("galaxy_id", galaxyId)
    .order("position", { ascending: true });
  
  if (error) {
    console.error("Error fetching quicklinks:", error);
    return [];
  }
  
  return data || [];
}

/**
 * Get pinned quicklinks for current user
 */
export async function getPinnedQuicklinks(workspaceId: string): Promise<Quicklink[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return [];
  
  const { data, error } = await supabase
    .from("quicklinks")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("owner_id", user.id)
    .eq("is_pinned", true)
    .order("label", { ascending: true });
  
  if (error) {
    console.error("Error fetching pinned quicklinks:", error);
    return [];
  }
  
  return data || [];
}

/**
 * Create a new quicklink
 */
export async function createQuicklink(
  galaxyId: string,
  workspaceId: string,
  data: {
    label: string;
    url: string;
    emoji?: string;
    color?: string;
    icon_url?: string;
    open_in?: QuicklinkOpenBehavior;
    is_pinned?: boolean;
  }
): Promise<{ success: boolean; quicklink?: Quicklink; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }
  
  // Get the next position
  const { count } = await supabase
    .from("quicklinks")
    .select("*", { count: "exact", head: true })
    .eq("galaxy_id", galaxyId);
  
  const { data: quicklink, error } = await supabase
    .from("quicklinks")
    .insert({
      galaxy_id: galaxyId,
      workspace_id: workspaceId,
      owner_id: user.id,
      label: data.label,
      url: data.url,
      emoji: data.emoji,
      color: data.color,
      icon_url: data.icon_url,
      open_in: data.open_in || "new_tab",
      is_pinned: data.is_pinned || false,
      position: count || 0,
    })
    .select()
    .single();
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  
  return { success: true, quicklink };
}

/**
 * Update a quicklink
 */
export async function updateQuicklink(
  quicklinkId: string,
  updates: Partial<Pick<Quicklink, "label" | "url" | "emoji" | "color" | "icon_url" | "open_in" | "is_pinned">>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from("quicklinks")
    .update(updates)
    .eq("id", quicklinkId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
}

/**
 * Toggle quicklink pinned state
 */
export async function toggleQuicklinkPinned(
  quicklinkId: string,
  isPinned: boolean
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from("quicklinks")
    .update({ is_pinned: isPinned })
    .eq("id", quicklinkId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
}

/**
 * Reorder quicklinks within a galaxy
 */
export async function reorderQuicklinks(
  updates: { id: string; position: number }[]
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const results = await Promise.all(
    updates.map(({ id, position }) =>
      supabase
        .from("quicklinks")
        .update({ position })
        .eq("id", id)
    )
  );
  
  const errors = results.filter((r) => r.error);
  if (errors.length > 0) {
    return { success: false, error: "Failed to reorder quicklinks" };
  }
  
  return { success: true };
}

/**
 * Move quicklink to a different galaxy
 */
export async function moveQuicklink(
  quicklinkId: string,
  newGalaxyId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  // Get the next position in the target galaxy
  const { count } = await supabase
    .from("quicklinks")
    .select("*", { count: "exact", head: true })
    .eq("galaxy_id", newGalaxyId);
  
  const { error } = await supabase
    .from("quicklinks")
    .update({
      galaxy_id: newGalaxyId,
      position: count || 0,
    })
    .eq("id", quicklinkId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
}

/**
 * Delete a quicklink
 */
export async function deleteQuicklink(
  quicklinkId: string,
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const { error } = await supabase
    .from("quicklinks")
    .delete()
    .eq("id", quicklinkId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  revalidatePath(`/workspaces/${workspaceId}/quicklinks`);
  
  return { success: true };
}

/**
 * Track quicklink visit
 */
export async function trackQuicklinkVisit(
  quicklinkId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  
  const { data: link, error: fetchError } = await supabase
    .from("quicklinks")
    .select("visit_count")
    .eq("id", quicklinkId)
    .single();
  
  if (fetchError || !link) {
    return { success: false, error: "Quicklink not found" };
  }
  
  const { error } = await supabase
    .from("quicklinks")
    .update({
      visit_count: link.visit_count + 1,
      last_visited_at: new Date().toISOString(),
    })
    .eq("id", quicklinkId);
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
}

/**
 * Search quicklinks
 */
export async function searchQuicklinks(
  workspaceId: string,
  query: string
): Promise<Quicklink[]> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return [];
  
  const { data, error } = await supabase
    .from("quicklinks")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("owner_id", user.id)
    .ilike("label", `%${query}%`)
    .order("visit_count", { ascending: false })
    .limit(10);
  
  if (error) {
    console.error("Error searching quicklinks:", error);
    return [];
  }
  
  return data || [];
}

