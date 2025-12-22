"use client";

import { useState, useRef } from "react";
import { Upload, File, Trash2, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import type { AttachmentWithUrl } from "@/types/app.types";

interface ItemAttachmentsProps {
  itemId: string;
  workspaceId: string;
  boardId: string;
  attachments: AttachmentWithUrl[];
  canEdit: boolean;
  onAttachmentAdded: (attachment: AttachmentWithUrl) => void;
}

export function ItemAttachments({
  itemId,
  workspaceId,
  boardId,
  attachments,
  canEdit,
  onAttachmentAdded,
}: ItemAttachmentsProps) {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // Generate unique path
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const storagePath = `${workspaceId}/${boardId}/${itemId}/${timestamp}-${safeName}`;

      // Upload to Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from("attachments")
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      // Create attachment record
      const { data: attachment, error: dbError } = await supabase
        .from("item_attachments")
        .insert({
          item_id: itemId,
          storage_path: storagePath,
          file_name: file.name,
          mime_type: file.type,
          size: file.size,
          created_by: user.id,
        })
        .select()
        .single();

      if (dbError) throw dbError;

      // Get signed URL
      const { data: urlData } = await supabase.storage
        .from("attachments")
        .createSignedUrl(storagePath, 3600);

      onAttachmentAdded({
        ...attachment,
        url: urlData?.signedUrl || "",
      });
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDelete = async (attachment: AttachmentWithUrl) => {
    try {
      // Delete from storage
      await supabase.storage
        .from("attachments")
        .remove([attachment.storage_path]);

      // Delete record
      await supabase
        .from("item_attachments")
        .delete()
        .eq("id", attachment.id);
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="flex flex-col h-full">
      {/* Upload button */}
      {canEdit && (
        <div className="mb-4">
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleUpload}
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
                Upload File
              </>
            )}
          </Button>
        </div>
      )}

      {/* Attachments list */}
      <ScrollArea className="flex-1 -mx-4 px-4">
        {attachments.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">
            No attachments yet.
          </p>
        ) : (
          <div className="space-y-2">
            {attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors group"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <File className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {attachment.file_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(attachment.size)} •{" "}
                    {formatRelativeTime(attachment.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {attachment.url && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      asChild
                    >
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
                      onClick={() => handleDelete(attachment)}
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

