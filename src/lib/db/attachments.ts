import { createClient } from "@/lib/supabase/server";
import type { ItemAttachment } from "@/types/database.types";
import type { AttachmentWithUrl } from "@/types/app.types";

/**
 * Get all attachments for an item with download URLs
 */
export async function getItemAttachments(itemId: string): Promise<AttachmentWithUrl[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_attachments")
    .select("*")
    .eq("item_id", itemId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  // Generate signed URLs for each attachment
  const attachmentsWithUrls = await Promise.all(
    data.map(async (attachment) => {
      const { data: urlData } = await supabase.storage
        .from("attachments")
        .createSignedUrl(attachment.storage_path, 3600); // 1 hour expiry

      return {
        ...attachment,
        url: urlData?.signedUrl || "",
      };
    })
  );

  return attachmentsWithUrls;
}

