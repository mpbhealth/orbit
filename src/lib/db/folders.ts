import { createClient } from "@/lib/supabase/server";
import type { BoardFolder } from "@/types/database.types";

export async function getWorkspaceFolders(workspaceId: string): Promise<BoardFolder[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_folders")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching board folders:", error);
    return [];
  }

  return data;
}
