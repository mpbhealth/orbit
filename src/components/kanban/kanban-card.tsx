"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, MessageSquare, GripVertical } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatDate, isOverdue, isDueSoon } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import type { ItemWithCells } from "@/types/app.types";
import type { Profile } from "@/types/database.types";

interface KanbanCardProps {
  item: ItemWithCells;
  members: Profile[];
  canEdit: boolean;
  isDragging?: boolean;
}

export function KanbanCard({
  item,
  members,
  canEdit,
  isDragging,
}: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({
    id: item.id,
    disabled: !canEdit,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const assignee = item.assignee || members.find((m) => m.id === item.assignee_id);
  const dueDate = item.due_date;
  const overdue = dueDate ? isOverdue(dueDate) : false;
  const dueSoon = dueDate ? isDueSoon(dueDate) : false;

  return (
    <Card
      ref={setNodeRef}
      style={style}
      className={cn(
        "cursor-pointer hover:shadow-md transition-shadow",
        (isDragging || isSortableDragging) && "opacity-50 rotate-3 shadow-lg",
        canEdit && "cursor-grab active:cursor-grabbing"
      )}
      {...attributes}
      {...listeners}
    >
      <CardContent className="p-3">
        <div className="space-y-2">
          {/* Title */}
          <p className="text-sm font-medium line-clamp-2">{item.name}</p>

          {/* Metadata */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {/* Due date */}
              {dueDate && (
                <div
                  className={cn(
                    "flex items-center gap-1",
                    overdue && "text-destructive",
                    dueSoon && !overdue && "text-amber-600 dark:text-amber-400"
                  )}
                >
                  <Calendar className="h-3 w-3" />
                  {formatDate(dueDate)}
                </div>
              )}

              {/* Comment count placeholder */}
              {/* <div className="flex items-center gap-1">
                <MessageSquare className="h-3 w-3" />
                0
              </div> */}
            </div>

            {/* Assignee */}
            {assignee && (
              <Avatar className="h-6 w-6">
                <AvatarImage src={assignee.avatar_url || undefined} />
                <AvatarFallback className="text-[10px]">
                  {assignee.full_name?.slice(0, 2).toUpperCase() || "?"}
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

