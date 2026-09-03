import { createClient } from "@/lib/supabase/server";
import type { WorkspaceWithRole } from "@/types/app.types";

/**
 * Get all workspaces for the current user
 */
export async function getUserWorkspaces(): Promise<WorkspaceWithRole[]> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("workspace_memberships")
    .select(`
      role,
      workspace:workspaces (
        id,
        name,
        created_by,
        created_at,
        training_mode
      )
    `)
    .eq("user_id", user.id)
    .eq("status", "active");

  if (error || !data) {
    return [];
  }

  return data
    .filter((item) => item.workspace)
    .map((item) => ({
      ...(item.workspace as unknown as WorkspaceWithRole),
      role: item.role,
    }));
}

/**
 * Get a single workspace by ID
 */
export async function getWorkspace(workspaceId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workspaces")
    .select("*")
    .eq("id", workspaceId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get the current user's role in a workspace
 */
export async function getWorkspaceRole(workspaceId: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from("workspace_memberships")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (error) {
    return null;
  }

  return data.role;
}

/**
 * Get workspace with user's role
 */
export async function getWorkspaceWithRole(
  workspaceId: string
): Promise<WorkspaceWithRole | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: membership, error: membershipError } = await supabase
    .from("workspace_memberships")
    .select(`
      role,
      workspace:workspaces (
        id,
        name,
        created_by,
        created_at,
        training_mode
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (membershipError || !membership?.workspace) {
    return null;
  }

  return {
    ...(membership.workspace as unknown as WorkspaceWithRole),
    role: membership.role,
  };
}

/**
 * Get all memberships for a workspace
 */
export async function getWorkspaceMemberships(workspaceId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workspace_memberships")
    .select(`
      workspace_id,
      user_id,
      role,
      status,
      created_at,
      user:profiles (
        id,
        full_name,
        avatar_url,
        created_at
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching workspace memberships:", error);
    return [];
  }

  return data || [];
}

