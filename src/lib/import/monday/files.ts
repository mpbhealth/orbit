import type { SupabaseClient } from "@supabase/supabase-js";
import { mondayAssetUrl } from "./api";
import type { MondayFile } from "./types";

function safeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 120) || "file";
}

export function mondayFileDownloadUrls(file: MondayFile): string[] {
  const urls: string[] = [];
  if (file.assetId) urls.push(mondayAssetUrl(file.assetId));
  if (file.url && /^https?:\/\//i.test(file.url)) urls.push(file.url);
  return [...new Set(urls)];
}

async function downloadBytes(
  url: string,
  token?: string
): Promise<{ bytes: Uint8Array; mime: string } | null> {
  const headers: HeadersInit = {};
  if (token) headers.Authorization = token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      headers,
      signal: controller.signal,
      redirect: "follow",
    });
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength === 0) return null;
    return {
      bytes,
      mime: response.headers.get("content-type") || "application/octet-stream",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function ingestMondayFiles(input: {
  admin: SupabaseClient;
  workspaceId: string;
  boardId: string;
  itemId: string;
  userId: string;
  files: MondayFile[];
  token?: string;
}): Promise<Array<{ name: string; url: string }>> {
  const written: Array<{ name: string; url: string }> = [];

  for (const file of input.files) {
    const filename = safeName(file.name);
    const stamp = Date.now();
    const storagePath = `${input.workspaceId}/${input.boardId}/${input.itemId}/monday-${stamp}-${filename}`;

    let bytes: Uint8Array | null = null;
    let mime = "application/octet-stream";

    for (const url of mondayFileDownloadUrls(file)) {
      const downloaded = await downloadBytes(url, input.token);
      if (downloaded) {
        bytes = downloaded.bytes;
        mime = downloaded.mime;
        break;
      }
    }

    if (!bytes) {
      const note = file.url
        ? `Imported from Monday\n${file.name}\n${file.url}\n`
        : `Imported from Monday\n${file.name}\n`;
      bytes = new TextEncoder().encode(note);
      mime = "text/plain";
    }

    const { error: uploadError } = await input.admin.storage
      .from("attachments")
      .upload(storagePath, Buffer.from(bytes), {
        contentType: mime,
        upsert: false,
      });

    let storedUrl = file.url && /^https?:\/\//i.test(file.url) ? file.url : "";

    if (!uploadError) {
      await input.admin.from("item_attachments").insert({
        item_id: input.itemId,
        storage_path: storagePath,
        file_name: file.name,
        mime_type: mime,
        size: bytes.byteLength,
        created_by: input.userId,
      });

      const { data: signed } = await input.admin.storage
        .from("attachments")
        .createSignedUrl(storagePath, 60 * 60 * 24 * 7);
      storedUrl = storedUrl || signed?.signedUrl || "";
    }

    written.push({
      name: file.name,
      url: storedUrl,
    });
  }

  return written;
}
