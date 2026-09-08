"use server";

import {
  channelInWorkspace,
  itemInWorkspace,
  requireWorkspaceMember,
  requireUser,
} from "@/lib/auth/tenant";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/actions/workspaces";
import { buildStoragePath, FILE_OWNER_TYPES, type FileOwnerType } from "./path";

export { buildStoragePath, FILE_OWNER_TYPES, type FileOwnerType } from "./path";

const MAX_BYTES = 50 * 1024 * 1024;

export type IngestedFile = {
  id: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export async function ingestFile(formData: FormData): Promise<ActionResult<IngestedFile>> {
  const workspaceId = String(formData.get("workspaceId") || "");
  const ownerType = String(formData.get("ownerType") || "") as FileOwnerType;
  const ownerId = String(formData.get("ownerId") || "");
  const file = formData.get("file");

  if (!workspaceId || !FILE_OWNER_TYPES.includes(ownerType) || !ownerId) {
    return { success: false, error: "Invalid file owner" };
  }
  if (!(file instanceof File)) {
    return { success: false, error: "Missing file" };
  }
  if (file.size > MAX_BYTES) {
    return { success: false, error: "File exceeds 50 MB" };
  }

  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  if (!(await ownerInWorkspace(access.supabase, workspaceId, ownerType, ownerId))) {
    return { success: false, error: "Forbidden" };
  }

  const storagePath = buildStoragePath(workspaceId, ownerType, ownerId, file.name);
  const admin = await createAdminClient();
  const bytes = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await admin.storage.from("attachments").upload(storagePath, bytes, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });

  if (uploadError) {
    return { success: false, error: uploadError.message };
  }

  const { data, error } = await access.supabase
    .from("file_objects")
    .insert({
      workspace_id: workspaceId,
      owner_type: ownerType,
      owner_id: ownerId,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
      created_by: access.user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    await admin.storage.from("attachments").remove([storagePath]);
    return { success: false, error: error?.message || "Failed to record file" };
  }

  if (ownerType === "item") {
    await access.supabase.from("item_attachments").insert({
      item_id: ownerId,
      storage_path: storagePath,
      file_name: file.name,
      mime_type: file.type || "application/octet-stream",
      size: file.size,
      created_by: access.user.id,
    });
  }

  return {
    success: true,
    data: {
      id: data.id,
      storagePath,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
    },
  };
}

async function ownerInWorkspace(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  ownerType: FileOwnerType,
  ownerId: string
): Promise<boolean> {
  switch (ownerType) {
    case "item":
      return itemInWorkspace(supabase, ownerId, workspaceId);
    case "item_comment": {
      const { data } = await supabase
        .from("item_comments")
        .select("item_id")
        .eq("id", ownerId)
        .maybeSingle();
      return data ? itemInWorkspace(supabase, data.item_id, workspaceId) : false;
    }
    case "channel_message": {
      const { data } = await supabase
        .from("channel_messages")
        .select("channel_id")
        .eq("id", ownerId)
        .maybeSingle();
      return data ? channelInWorkspace(supabase, data.channel_id, workspaceId) : false;
    }
    case "mail_message": {
      const { data } = await supabase
        .from("mail_messages")
        .select("id")
        .eq("id", ownerId)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      return Boolean(data);
    }
    case "broadcast": {
      const { data } = await supabase
        .from("broadcasts")
        .select("id")
        .eq("id", ownerId)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      return Boolean(data);
    }
    case "assistant": {
      const { data } = await supabase
        .from("assistant_threads")
        .select("id")
        .eq("id", ownerId)
        .eq("workspace_id", workspaceId)
        .maybeSingle();
      return Boolean(data);
    }
    default:
      return false;
  }
}

export async function signedFileUrl(fileId: string): Promise<ActionResult<{ url: string }>> {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error };

  const { data: file, error } = await auth.supabase
    .from("file_objects")
    .select("storage_path, workspace_id")
    .eq("id", fileId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !file) {
    return { success: false, error: "File not found" };
  }

  const member = await requireWorkspaceMember(file.workspace_id);
  if (!member.ok) return { success: false, error: member.error };

  const admin = await createAdminClient();
  const { data: signed, error: signError } = await admin.storage
    .from("attachments")
    .createSignedUrl(file.storage_path, 3600);

  if (signError || !signed?.signedUrl) {
    return { success: false, error: signError?.message || "Could not sign URL" };
  }

  return { success: true, data: { url: signed.signedUrl } };
}
