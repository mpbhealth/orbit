"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "./workspaces";

const createFolderSchema = z.object({
  workspaceId: z.string().uuid(),
  name: z.string().trim().min(1, "Name is required").max(80),
});

const renameFolderSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
});

export async function createFolder(
  formData: FormData
): Promise<ActionResult<{ id: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const parsed = createFolderSchema.safeParse({
    workspaceId: formData.get("workspaceId"),
    name: formData.get("name"),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { workspaceId, name } = parsed.data;

  const { data: last } = await supabase
    .from("board_folders")
    .select("position")
    .eq("workspace_id", workspaceId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data, error } = await supabase
    .from("board_folders")
    .insert({
      workspace_id: workspaceId,
      name,
      position: (last?.position ?? -1) + 1,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/workspaces/${workspaceId}/boards`);
  return { success: true, data: { id: data.id } };
}

export async function renameFolder(
  folderId: string,
  formData: FormData
): Promise<ActionResult> {
  const supabase = await createClient();
  const parsed = renameFolderSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { data: folder, error: folderError } = await supabase
    .from("board_folders")
    .select("workspace_id")
    .eq("id", folderId)
    .single();

  if (folderError || !folder) {
    return { success: false, error: "Folder not found" };
  }

  const { error } = await supabase
    .from("board_folders")
    .update({ name: parsed.data.name })
    .eq("id", folderId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath(`/workspaces/${folder.workspace_id}/boards`);
  return { success: true };
}

export async function deleteFolder(folderId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { data: folder } = await supabase
    .from("board_folders")
    .select("workspace_id")
    .eq("id", folderId)
    .single();

  const { error } = await supabase.from("board_folders").delete().eq("id", folderId);

  if (error) {
    return { success: false, error: error.message };
  }

  if (folder) {
    revalidatePath(`/workspaces/${folder.workspace_id}/boards`);
  }

  return { success: true };
}
