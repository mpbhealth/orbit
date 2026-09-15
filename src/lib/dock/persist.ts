import type { DockLayout, Json } from "@/types/database.types";
import { writeStoredDockLayout } from "./actions";

type DockPrefsClient = {
  from: (table: "user_dock_prefs") => {
    select: (columns: "layout") => {
      eq: (column: "user_id", value: string) => {
        maybeSingle: () => PromiseLike<{
          data: { layout: Json } | null;
          error: { code?: string; message: string } | null;
        }>;
      };
    };
    upsert: (
      values: { user_id: string; layout: Json; updated_at: string },
      options: { onConflict: string }
    ) => PromiseLike<{ error: { message: string } | null }>;
  };
};

export async function persistUserDockLayout(
  client: DockPrefsClient,
  userId: string,
  workspaceId: string,
  layout: DockLayout
): Promise<{ success: boolean; error?: string }> {
  const { data, error: readError } = await client
    .from("user_dock_prefs")
    .select("layout")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError && readError.code !== "PGRST116") {
    return { success: false, error: readError.message };
  }

  const { error } = await client.from("user_dock_prefs").upsert(
    {
      user_id: userId,
      layout: writeStoredDockLayout(data?.layout, workspaceId, layout) as Json,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}
