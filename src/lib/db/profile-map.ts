import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export type ProfileSnippet = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
};

export function uniqueNonEmptyIds(ids: Array<string | null | undefined>): string[] {
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

/**
 * Load profiles by id. Do not embed `profiles` through user FKs — those
 * point at auth.users, so PostgREST returns 400.
 */
export async function mapProfilesById(
  supabase: SupabaseClient<Database>,
  ids: Array<string | null | undefined>
): Promise<Map<string, ProfileSnippet>> {
  const unique = uniqueNonEmptyIds(ids);
  const map = new Map<string, ProfileSnippet>();
  if (unique.length === 0) return map;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url")
    .in("id", unique);

  for (const row of data ?? []) {
    map.set(row.id, row);
  }
  return map;
}

export async function getActiveMembershipsWithProfiles(
  supabase: SupabaseClient<Database>,
  workspaceId: string
) {
  const { data: members } = await supabase
    .from("workspace_memberships")
    .select("user_id, role")
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  const profiles = await mapProfilesById(
    supabase,
    (members ?? []).map((member) => member.user_id)
  );

  return (members ?? []).map((member) => ({
    ...member,
    profile: profiles.get(member.user_id) ?? null,
  }));
}
