import { createClient } from "@/lib/supabase/server";
import { mapProfilesById } from "@/lib/db/profile-map";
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
    .select("*")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  const actors = await mapProfilesById(
    supabase,
    data.map((log) => log.actor_id)
  );

  return data.map((log) => ({
    ...log,
    actor: (log.actor_id ? actors.get(log.actor_id) : undefined) as unknown as Profile,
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
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  const actors = await mapProfilesById(
    supabase,
    data.map((log) => log.actor_id)
  );

  return data.map((log) => ({
    ...log,
    actor: (log.actor_id ? actors.get(log.actor_id) : undefined) as unknown as Profile,
  }));
}

