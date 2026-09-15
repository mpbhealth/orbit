"use client";

import { useState, useRef, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { Send, MoreHorizontal, Trash2, Pencil, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RichEditor, RichHtml, type ComposerFile } from "@/components/composer/rich-editor";
import { ingestFile } from "@/lib/files/ingest";
import { sanitizeComposerHtml } from "@/lib/composer/sanitize";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createComment, deleteComment, updateComment } from "@/lib/actions/comments";
import { formatRelativeTime } from "@/lib/utils/dates";
import { useUser } from "@/providers/supabase-provider";
import type { CommentWithAuthor } from "@/types/app.types";
import type { Profile } from "@/types/database.types";
import { FeatureTip } from "@/components/learn/FeatureTip";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { useCurrentWorkspace } from "@/providers/workspace-provider";

interface ItemCommentsProps {
  itemId: string;
  comments: CommentWithAuthor[];
  members: Profile[];
  canEdit: boolean;
  onCommentAdded: (comment: CommentWithAuthor) => void;
}

export function ItemComments({
  itemId,
  comments,
  members,
  canEdit,
  onCommentAdded,
}: ItemCommentsProps) {
  const { user } = useUser();
  const { workspace: currentWorkspace } = useCurrentWorkspace();
  const [body, setBody] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [files, setFiles] = useState<ComposerFile[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when new comments are added
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [comments.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || !canEdit) return;

    setIsSubmitting(true);

    const formData = new FormData();
    formData.append("itemId", itemId);
    formData.append("body", body.trim());
    if (bodyHtml) formData.append("bodyHtml", bodyHtml);

    const result = await createComment(formData);

    setIsSubmitting(false);

    if (result.success && result.data) {
      for (const file of files) {
        if (!currentWorkspace?.id) break;
        const upload = new FormData();
        upload.set("workspaceId", currentWorkspace.id);
        upload.set("ownerType", "item_comment");
        upload.set("ownerId", result.data.id);
        upload.set("file", file.file);
        await ingestFile(upload);
      }
      setFiles([]);
      setBodyHtml("");
      setBody("");
      // Optimistically add the comment
      onCommentAdded({
        id: result.data.id,
        item_id: itemId,
        user_id: user?.id || "",
        body: body.trim(),
        created_at: new Date().toISOString(),
        deleted_at: null,
        external_source: null,
        external_id: null,
        body_html: bodyHtml ? sanitizeComposerHtml(bodyHtml) : null,
        metadata: {},
        author: {
          id: user?.id || "",
          full_name: user?.user_metadata?.full_name || "You",
          avatar_url: user?.user_metadata?.avatar_url || null,
          is_super_admin: false,
          created_at: new Date().toISOString(),
        },
      });
    }
  };

  const handleUpdate = async (commentId: string) => {
    if (!editBody.trim()) return;

    await updateComment(commentId, editBody.trim());
    setEditingId(null);
    setEditBody("");
  };

  const handleDelete = async (commentId: string) => {
    await deleteComment(commentId);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Comments list */}
      <ScrollArea className="flex-1 -mx-4 px-4" ref={scrollRef}>
        <div className="space-y-4 pb-4">
          {comments.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No comments yet. Be the first to comment!
            </p>
          ) : (
            comments.map((comment) => {
              const isOwn = comment.user_id === user?.id;
              const isEditing = editingId === comment.id;

              return (
                <div key={comment.id} className="group">
                  <div className="flex gap-3">
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarImage src={comment.author?.avatar_url || undefined} />
                      <AvatarFallback className="text-xs">
                        {comment.author?.full_name?.slice(0, 2).toUpperCase() || "?"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium text-sm">
                          {comment.author?.full_name || "Unknown"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatRelativeTime(comment.created_at)}
                        </span>
                        {isOwn && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 opacity-0 group-hover:opacity-100"
                              >
                                <MoreHorizontal className="h-3 w-3" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setEditingId(comment.id);
                                  setEditBody(comment.body);
                                }}
                              >
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleDelete(comment.id)}
                                className="text-destructive"
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                      {isEditing ? (
                        <div className="space-y-2">
                          <Textarea
                            value={editBody}
                            onChange={(e) => setEditBody(e.target.value)}
                            className="min-h-[60px]"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleUpdate(comment.id)}
                            >
                              Save
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditingId(null);
                                setEditBody("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <RichHtml html={comment.body_html} fallback={comment.body} />
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      {/* Comment input */}
      {canEdit && (
        <form onSubmit={handleSubmit} className="pt-4 border-t">
          <LearnSpot id="item.comments">
          <FeatureTip tipId="boards.mentions">
          <RichEditor
            placeholder="Write an update / mention others with @"
            onChange={(html, text) => {
              setBodyHtml(html);
              setBody(text);
            }}
            onSubmit={() => void handleSubmit({ preventDefault() {} } as React.FormEvent)}
            files={files}
            onFilesChange={setFiles}
          />
          </FeatureTip>
          </LearnSpot>
          <div className="flex justify-between items-center mt-2">
            <p className="text-xs text-muted-foreground">
              Press ⌘+Enter to send
            </p>
            <Button type="submit" size="sm" disabled={!body.trim() || isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Send
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

