"use server";

import { createClient } from "@/lib/supabase/server";
import type { DockLayout, DockActionConfig } from "@/types/database.types";

// Default dock layout
const DEFAULT_DOCK_LAYOUT: DockLayout = {
  actions: [
    { id: "quick-add", enabled: true, position: 0 },
    { id: "quicklinks", enabled: true, position: 1 },
    { id: "search", enabled: true, position: 2 },
    { id: "my-work", enabled: true, position: 3 },
    { id: "inbox", enabled: true, position: 4 },
    { id: "automations", enabled: true, position: 5 },
    { id: "ai-copilot", enabled: true, position: 6 },
    { id: "messages", enabled: true, position: 7 },
  ],
  collapsed: false,
};

/**
 * Get dock preferences for a workspace
 */
export async function getDockPrefs(workspaceId: string): Promise<DockLayout> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) return DEFAULT_DOCK_LAYOUT;
  
  // Note: user_dock_prefs table may not be in generated types
  const { data, error } = await (supabase as any)
    .from("user_dock_prefs")
    .select("layout")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .single();
  
  if (error && error.code !== "PGRST116") {
    console.error("Error fetching dock prefs:", error);
    return DEFAULT_DOCK_LAYOUT;
  }
  
  if (!data) return DEFAULT_DOCK_LAYOUT;
  
  return data.layout as DockLayout;
}

/**
 * Save dock preferences
 */
export async function saveDockPrefs(
  workspaceId: string,
  layout: DockLayout
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }
  
  const { error } = await supabase
    .from("user_dock_prefs")
    .upsert(
      {
        user_id: user.id,
        workspace_id: workspaceId,
        layout,
      },
      {
        onConflict: "user_id,workspace_id",
      }
    );
  
  if (error) {
    return { success: false, error: error.message };
  }
  
  return { success: true };
}

/**
 * Toggle dock action enabled state
 */
export async function toggleDockAction(
  workspaceId: string,
  actionId: string,
  enabled: boolean
): Promise<{ success: boolean; error?: string }> {
  const layout = await getDockPrefs(workspaceId);
  
  const updatedActions = layout.actions.map((action) =>
    action.id === actionId ? { ...action, enabled } : action
  );
  
  return saveDockPrefs(workspaceId, {
    ...layout,
    actions: updatedActions,
  });
}

/**
 * Reorder dock actions
 */
export async function reorderDockActions(
  workspaceId: string,
  orderedIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const layout = await getDockPrefs(workspaceId);
  
  const updatedActions: DockActionConfig[] = orderedIds.map((id, index) => {
    const existing = layout.actions.find((a) => a.id === id);
    return existing
      ? { ...existing, position: index }
      : { id, enabled: true, position: index };
  });
  
  return saveDockPrefs(workspaceId, {
    ...layout,
    actions: updatedActions,
  });
}

/**
 * Toggle dock collapsed state
 */
export async function toggleDockCollapsed(
  workspaceId: string,
  collapsed: boolean
): Promise<{ success: boolean; error?: string }> {
  const layout = await getDockPrefs(workspaceId);
  
  return saveDockPrefs(workspaceId, {
    ...layout,
    collapsed,
  });
}

/**
 * Reset dock to default layout
 */
export async function resetDockToDefault(
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
  return saveDockPrefs(workspaceId, DEFAULT_DOCK_LAYOUT);
}


