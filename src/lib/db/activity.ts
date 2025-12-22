import { createClient } from "@/lib/supabase/server";
import type { ActivityLog, Profile } from "@/types/database.types";

interface ActivityLogWithActor extends ActivityLog {
  actor: Profile;
}

/**
 * Get activity log for an entity
 */
export async function getEntityActivity(
  entityType: ActivityLog["entity_type"],
  entityId: string,
  limit: number = 50
): Promise<ActivityLogWithActor[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("activity_log")
    .select(`
      *,
      actor:profiles!activity_log_actor_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((log) => ({
    ...log,
    actor: log.actor as unknown as Profile,
  }));
}

/**
 * Get activity log for a workspace
 */
export async function getWorkspaceActivity(
  workspaceId: string,
  limit: number = 100
): Promise<ActivityLogWithActor[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("activity_log")
    .select(`
      *,
      actor:profiles!activity_log_actor_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  return data.map((log) => ({
    ...log,
    actor: log.actor as unknown as Profile,
  }));
}

