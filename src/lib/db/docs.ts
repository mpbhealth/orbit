import { createClient } from "@/lib/supabase/server";
import type { WorkDoc } from "@/types/database.types";

export async function listWorkDocs(workspaceId: string): Promise<WorkDoc[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_docs")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("updated_at", { ascending: false });
  if (error) return [];
  return data ?? [];
}

export async function getWorkDoc(docId: string): Promise<WorkDoc | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("work_docs").select("*").eq("id", docId).maybeSingle();
  return data;
}

export async function getWorkDocTitles(docIds: string[]): Promise<Record<string, string>> {
  if (docIds.length === 0) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("work_docs").select("id, title").in("id", docIds);
  return Object.fromEntries((data ?? []).map((row) => [row.id, row.title]));
}
