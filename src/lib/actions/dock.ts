"use server";

import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_DOCK_LAYOUT,
  isDockIcon,
  readStoredDockLayout,
  withDockActionIcon,
  writeStoredDockLayout,
} from "@/lib/dock";
import type { DockLayout, DockActionConfig } from "@/types/database.types";

type DockPrefsClient = {
  from: (table: string) => {
    select: (columns: string) => {
      eq: (eqColumn: string, eqValue: string) => {
        maybeSingle: () => Promise<{ data: { layout?: unknown } | null; error: { code?: string; message: string } | null }>;
      };
    };
    upsert: (
      values: { user_id: string; layout: unknown },
      options: { onConflict: string }
    ) => Promise<{ error: { message: string } | null }>;
  };
};

async function readStoredRow(userId: string): Promise<unknown> {
  const supabase = await createClient();
  const { data, error } = await (supabase as unknown as DockPrefsClient)
    .from("user_dock_prefs")
    .select("layout")
    .eq("user_id", userId)
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    console.error("Error fetching dock prefs:", error);
    return null;
  }

  return data?.layout ?? null;
}

/**
 * Get dock preferences for a workspace
 */
export async function getDockPrefs(workspaceId: string): Promise<DockLayout> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return DEFAULT_DOCK_LAYOUT;

  return readStoredDockLayout(await readStoredRow(user.id), workspaceId);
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

  const stored = writeStoredDockLayout(await readStoredRow(user.id), workspaceId, layout);
  const { error } = await (supabase as unknown as DockPrefsClient)
    .from("user_dock_prefs")
    .upsert(
      {
        user_id: user.id,
        layout: stored,
      },
      {
        onConflict: "user_id",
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
    const existing = layout.actions.find((action) => action.id === id);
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
 * Change the icon for one dock action
 */
export async function saveDockActionIcon(
  workspaceId: string,
  actionId: string,
  icon: string
): Promise<{ success: boolean; error?: string }> {
  if (!isDockIcon(icon)) {
    return { success: false, error: "Unknown icon" };
  }

  const layout = await getDockPrefs(workspaceId);
  return saveDockPrefs(workspaceId, withDockActionIcon(layout, actionId, icon));
}

/**
 * Reset dock to default layout
 */
export async function resetDockToDefault(
  workspaceId: string
): Promise<{ success: boolean; error?: string }> {
  return saveDockPrefs(workspaceId, DEFAULT_DOCK_LAYOUT);
}
