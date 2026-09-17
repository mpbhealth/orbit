"use client";

import { useState, useEffect } from "react";
import { X, Calendar, User, Clock, ListTree, Link2, Timer } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { ItemComments } from "./item-comments";
import { ItemAttachments } from "./item-attachments";
import { ItemMailLinks } from "./item-mail-links";
import { ItemActivity } from "./item-activity";
import { AssigneePicker } from "./assignee-picker";
import { SubitemList } from "./subitem-list";
import { DependencyPicker } from "./dependency-picker";
import { TimeTracker } from "./time-tracker";
import { InlineCell } from "@/components/table-view/inline-cell";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { updateItem } from "@/lib/actions/items";
import { announceSupportTicket } from "@/lib/support/announce-ticket";
import { appendFileRefsToItemColumns, removeFileRefsFromItemColumns } from "@/lib/files/sync-cells";
import { formatDate, isOverdue, isDueSoon } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import type { ItemWithCells, CommentWithAuthor, AttachmentWithUrl } from "@/types/app.types";
import type { Profile, BoardColumn, ActivityLog } from "@/types/database.types";

interface ItemDrawerProps {
  item: ItemWithCells;
  columns: BoardColumn[];
  members: Profile[];
  workspaceId: string;
  onClose: () => void;
  canEdit: boolean;
}

interface ActivityLogWithActor extends ActivityLog {
  actor: Profile;
}

export function ItemDrawer({
  item,
  columns,
  members,
  workspaceId,
  onClose,
  canEdit,
}: ItemDrawerProps) {
  const supabase = useSupabaseClient();
  const [name, setName] = useState(item.name);
  const [isEditingName, setIsEditingName] = useState(false);
  const [comments, setComments] = useState<CommentWithAuthor[]>([]);
  const [attachments, setAttachments] = useState<AttachmentWithUrl[]>([]);
  const [activity, setActivity] = useState<ActivityLogWithActor[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch comments, attachments, and activity
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);

      const fallbackProfile = (userId: string): Profile =>
        members.find((member) => member.id === userId) || {
          id: userId,
          full_name: "Imported",
          avatar_url: null,
          is_super_admin: false,
          created_at: item.created_at,
        };

      const [commentsRes, attachmentsRes, activityRes] = await Promise.all([
        supabase
          .from("item_comments")
          .select("*")
          .eq("item_id", item.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: true }),
        supabase
          .from("item_attachments")
          .select("*")
          .eq("item_id", item.id)
          .is("deleted_at", null)
          .order("created_at", { ascending: false }),
        supabase
          .from("activity_log")
          .select("*")
          .eq("entity_id", item.id)
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

      if (commentsRes.data) {
        setComments(
          commentsRes.data.map((comment) => ({
            ...comment,
            author: fallbackProfile(comment.user_id),
          }))
        );
      }

      const cellFiles = columns
        .filter((column) => column.type === "file")
        .flatMap((column) => {
          const value = item.cells[column.id]?.value as
            | { files?: Array<{ name: string; url: string }> }
            | undefined;
          return value?.files ?? [];
        });

      const fromStorage = await Promise.all(
        (attachmentsRes.data || []).map(async (attachment) => {
          const { data: urlData } = attachment.storage_path
            ? await supabase.storage.from("attachments").createSignedUrl(attachment.storage_path, 3600)
            : { data: null };
          return {
            ...attachment,
            url: urlData?.signedUrl || "",
          };
        })
      );
      const fromCells = cellFiles
        .filter((file) => !fromStorage.some((attachment) => attachment.file_name === file.name))
        .map((file, index) => ({
          id: `cell-file-${index}`,
          item_id: item.id,
          storage_path: "",
          file_name: file.name,
          mime_type: "text/plain",
          size: 0,
          created_by: item.created_by,
          created_at: item.created_at,
          deleted_at: null,
          url: file.url,
        }));
      setAttachments([...fromStorage, ...fromCells]);

      if (activityRes.data) {
        setActivity(
          activityRes.data.map((entry) => ({
            ...entry,
            actor: fallbackProfile(entry.actor_id),
          }))
        );
      }

      setIsLoading(false);
    };

    fetchData();
  }, [item.id, item.cells, item.created_at, item.created_by, columns, members, supabase]);

  const handleNameSave = async () => {
    if (name.trim() !== item.name && canEdit) {
      await updateItem(item.id, { name: name.trim() });
    }
    setIsEditingName(false);
  };

  const handleAssigneeChange = async (userId: string | null) => {
    if (!canEdit) return;
    const result = await updateItem(item.id, { assignee_id: userId });
    if (result.success) {
      announceSupportTicket(result.data?.support);
    }
  };

  const handleDueDateChange = async (date: string | null) => {
    if (canEdit) {
      await updateItem(item.id, { due_date: date });
    }
  };

  const handleStartDateChange = async (date: string | null) => {
    if (canEdit) {
      await updateItem(item.id, { start_date: date });
    }
  };

  const dueDate = item.due_date;
  const overdue = dueDate ? isOverdue(dueDate) : false;
  const dueSoon = dueDate ? isDueSoon(dueDate) : false;

  return (
    <LearnSpot id="item.drawer" className="contents">
    <div
      data-tour="item-drawer"
      className="fixed inset-0 z-[60] flex w-full flex-col bg-background shadow-xl animate-slide-in-right pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] lg:inset-y-0 lg:left-auto lg:right-0 lg:max-w-lg lg:border-l lg:pb-0"
    >
      <ChecklistOnVisit itemId="item" />
      {/* Header */}
      <div className="flex items-start justify-between p-4 border-b">
        <div className="flex-1 pr-4">
          {isEditingName && canEdit ? (
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={handleNameSave}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleNameSave();
                if (e.key === "Escape") {
                  setName(item.name);
                  setIsEditingName(false);
                }
              }}
              autoFocus
              className="text-lg font-semibold"
            />
          ) : (
            <h2
              onClick={() => canEdit && setIsEditingName(true)}
              className={cn(
                "text-lg font-semibold",
                canEdit && "cursor-text hover:bg-muted/50 rounded px-1 -mx-1"
              )}
            >
              {item.name}
            </h2>
          )}
          <p className="text-sm text-muted-foreground mt-1">
            Created {formatDate(item.created_at)}
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* Properties */}
      <div className="p-4 space-y-4 border-b">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Assignee */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              Assignee
            </label>
            <AssigneePicker
              value={item.assignee_id}
              members={members}
              onChange={handleAssigneeChange}
              disabled={!canEdit}
            />
          </div>

          {/* Due date */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              Due Date
            </label>
            <Input
              type="date"
              value={item.due_date || ""}
              onChange={(e) => handleDueDateChange(e.target.value || null)}
              disabled={!canEdit}
              className={cn(
                "h-9",
                overdue && "border-destructive text-destructive",
                dueSoon && !overdue && "border-amber-500 text-amber-600"
              )}
            />
            {overdue && (
              <Badge variant="destructive" className="text-xs">
                Overdue
              </Badge>
            )}
            {dueSoon && !overdue && (
              <Badge className="text-xs bg-amber-500/10 text-amber-600">
                Due soon
              </Badge>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Start Date
            </label>
            <Input
              type="date"
              value={item.start_date || ""}
              onChange={(e) => handleStartDateChange(e.target.value || null)}
              disabled={!canEdit}
              className="h-9"
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="comments" className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="mx-4 mt-4 flex h-auto flex-nowrap gap-1 overflow-x-auto scrollbar-hide">
          <LearnSpot id="item.comments">
            <TabsTrigger value="comments">Updates ({comments.length})</TabsTrigger>
          </LearnSpot>
          <LearnSpot id="item.files">
            <TabsTrigger value="attachments">Files ({attachments.length})</TabsTrigger>
          </LearnSpot>
          <LearnSpot id="item.activity">
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </LearnSpot>
          <LearnSpot id="item.subitems">
            <TabsTrigger value="details" className="gap-1.5">
              <ListTree className="h-3.5 w-3.5" />
              Details
            </TabsTrigger>
          </LearnSpot>
          <LearnSpot id="item.time">
            <TabsTrigger value="time" className="gap-1.5">
              <Timer className="h-3.5 w-3.5" />
              Time
            </TabsTrigger>
          </LearnSpot>
        </TabsList>

        <div className="flex-1 overflow-hidden">
          <TabsContent value="details" className="h-full m-0 p-4 overflow-auto">
            <ScrollArea className="h-full">
              <div className="space-y-6">
                {/* Subitems - only show for top-level items */}
                {!item.parent_id && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium flex items-center gap-2">
                      <ListTree className="h-4 w-4 text-muted-foreground" />
                      Subitems
                    </h3>
                    <SubitemList
                      parentId={item.id}
                      boardId={item.board_id}
                      members={members}
                      statusColumn={columns.find((c) => c.key === "status")}
                      canEdit={canEdit}
                    />
                  </div>
                )}

                <Separator />

                {/* Dependencies */}
                <div className="space-y-2">
                  <h3 className="text-sm font-medium flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-muted-foreground" />
                    Dependencies
                  </h3>
                  <DependencyPicker
                    itemId={item.id}
                    boardId={item.board_id}
                    canEdit={canEdit}
                  />
                </div>

                {columns.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <h3 className="text-sm font-medium">Columns</h3>
                      {columns.map((column) => (
                        <div key={column.id} className="space-y-1">
                          <label className="text-xs text-muted-foreground">{column.name}</label>
                          <InlineCell
                            item={item}
                            column={column}
                            members={members}
                            canEdit={canEdit}
                            variant="drawer"
                            columns={columns}
                          />
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="time" className="h-full m-0 p-4 overflow-auto">
            <ScrollArea className="h-full">
              <TimeTracker
                itemId={item.id}
                estimatedMinutes={item.estimated_minutes}
                canEdit={canEdit}
              />
            </ScrollArea>
          </TabsContent>

          <TabsContent value="comments" className="h-full m-0 p-4">
            <ItemComments
              itemId={item.id}
              comments={comments}
              members={members}
              canEdit={canEdit}
              onCommentAdded={(comment) =>
                setComments((prev) => [...prev, comment])
              }
            />
          </TabsContent>

          <TabsContent value="attachments" className="h-full m-0 p-4">
            <ItemAttachments
              itemId={item.id}
              workspaceId={workspaceId}
              boardId={item.board_id}
              attachments={attachments}
              canEdit={canEdit}
              onAttachmentAdded={(attachment) => {
                setAttachments((prev) => [attachment, ...prev]);
                if (attachment.url) {
                  void appendFileRefsToItemColumns(item, columns, {
                    name: attachment.file_name,
                    url: attachment.url,
                  });
                }
              }}
              onAttachmentRemoved={(attachment) => {
                setAttachments((prev) => prev.filter((entry) => entry.id !== attachment.id));
                void removeFileRefsFromItemColumns(item, columns, attachment.file_name);
              }}
            />
            <LearnSpot id="item.mail">
              <ItemMailLinks workspaceId={workspaceId} itemId={item.id} />
            </LearnSpot>
          </TabsContent>

          <TabsContent value="activity" className="h-full m-0 p-4">
            <ItemActivity activity={activity} isLoading={isLoading} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
    </LearnSpot>
  );
}

