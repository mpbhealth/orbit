"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { sanitizeComposerHtml } from "@/lib/composer/sanitize";
import type { ActionResult } from "./workspaces";
import type { WorkDoc } from "@/types/database.types";

export async function createWorkDocAction(
  workspaceId: string,
  title = "Untitled"
): Promise<ActionResult<{ id: string }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const { data, error } = await access.supabase
    .from("work_docs")
    .insert({
      workspace_id: workspaceId,
      title: title.trim() || "Untitled",
      content: "",
      created_by: access.user.id,
      updated_by: access.user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || "Could not create doc" };
  }
  revalidatePath("/", "layout");
  return { success: true, data: { id: data.id } };
}

export async function saveWorkDocAction(input: {
  docId: string;
  title: string;
  content: string;
  expectedVersion: number;
}): Promise<ActionResult<{ version: number }>> {
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from("work_docs")
    .select("id, workspace_id, version")
    .eq("id", input.docId)
    .maybeSingle();
  if (!doc) return { success: false, error: "Doc not found" };

  const access = await requireWorkspaceMember(doc.workspace_id);
  if (!access.ok) return { success: false, error: access.error };

  if (doc.version !== input.expectedVersion) {
    return { success: false, error: "Someone else saved this doc. Reload and try again." };
  }

  const { data, error } = await access.supabase
    .from("work_docs")
    .update({
      title: input.title.trim() || "Untitled",
      content: sanitizeComposerHtml(input.content),
      version: doc.version + 1,
      updated_by: access.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.docId)
    .eq("version", input.expectedVersion)
    .select("version")
    .maybeSingle();

  if (error) return { success: false, error: error.message };
  if (!data) {
    return { success: false, error: "Someone else saved this doc. Reload and try again." };
  }
  revalidatePath("/", "layout");
  return { success: true, data: { version: data.version } };
}

export async function getWorkDocAction(docId: string): Promise<WorkDoc | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("work_docs").select("*").eq("id", docId).maybeSingle();
  return data;
}
