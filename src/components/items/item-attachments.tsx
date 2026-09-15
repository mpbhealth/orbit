"use client";

import { useRef, useState } from "react";
import { Download, File, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ingestFile } from "@/lib/files/ingest";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import type { AttachmentWithUrl } from "@/types/app.types";

interface ItemAttachmentsProps {
  itemId: string;
  workspaceId: string;
  boardId: string;
  attachments: AttachmentWithUrl[];
  canEdit: boolean;
  onAttachmentAdded: (attachment: AttachmentWithUrl) => void;
  onAttachmentRemoved?: (attachment: AttachmentWithUrl) => void;
}

function isImage(attachment: AttachmentWithUrl) {
  return attachment.mime_type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/i.test(attachment.file_name);
}

export function ItemAttachments({
  itemId,
  workspaceId,
  attachments,
  canEdit,
  onAttachmentAdded,
  onAttachmentRemoved,
}: ItemAttachmentsProps) {
  const supabase = useSupabaseClient();
  const [isUploading, setIsUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const uploadFiles = async (fileList: File[]) => {
    if (!canEdit || fileList.length === 0) return;
    setIsUploading(true);
    try {
      for (const file of fileList) {
        const formData = new FormData();
        formData.append("workspaceId", workspaceId);
        formData.append("ownerType", "item");
        formData.append("ownerId", itemId);
        formData.append("file", file);
        const result = await ingestFile(formData);
        if (!result.success || !result.data) continue;
        const [{ data: urlData }, { data: row }] = await Promise.all([
          supabase.storage.from("attachments").createSignedUrl(result.data.storagePath, 3600),
          supabase
            .from("item_attachments")
            .select("*")
            .eq("item_id", itemId)
            .eq("storage_path", result.data.storagePath)
            .maybeSingle(),
        ]);
        onAttachmentAdded({
          ...(row ?? {
            id: result.data.id,
            item_id: itemId,
            storage_path: result.data.storagePath,
            file_name: result.data.fileName,
            mime_type: result.data.mimeType,
            size: result.data.sizeBytes,
            created_by: "",
            created_at: new Date().toISOString(),
            deleted_at: null,
          }),
          url: urlData?.signedUrl || "",
        });
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDelete = async (attachment: AttachmentWithUrl) => {
    if (attachment.storage_path) {
      await supabase.storage.from("attachments").remove([attachment.storage_path]);
    }
    if (!attachment.id.startsWith("cell-file-")) {
      await supabase.from("item_attachments").delete().eq("id", attachment.id);
    }
    onAttachmentRemoved?.(attachment);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex h-full flex-col">
      {canEdit && (
        <div
          className={cn(
            "mb-4 rounded-lg border border-dashed p-4 text-center",
            dragOver && "border-primary bg-primary/5"
          )}
          onDragOver={(event) => {
            event.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            void uploadFiles(Array.from(event.dataTransfer.files));
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={(event) => void uploadFiles(Array.from(event.target.files ?? []))}
            className="hidden"
            disabled={isUploading}
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="w-full"
          >
            {isUploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Drop files or browse
              </>
            )}
          </Button>
        </div>
      )}

      <ScrollArea className="flex-1 -mx-4 px-4">
        {attachments.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">No files yet.</p>
        ) : (
          <div className="space-y-2">
            {attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="group flex items-center gap-3 rounded-lg border bg-muted/30 p-3 transition-colors hover:bg-muted/50"
              >
                {isImage(attachment) && attachment.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={attachment.url}
                    alt=""
                    className="h-10 w-10 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <File className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{attachment.file_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(attachment.size)} • {formatRelativeTime(attachment.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                  {attachment.url && (
                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                      <a
                        href={attachment.url}
                        download={attachment.file_name}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                  )}
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={() => void handleDelete(attachment)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
