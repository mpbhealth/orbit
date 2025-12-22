"use client";

import { useDroppable } from "@dnd-kit/core";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils/cn";

interface KanbanColumnProps {
  id: string;
  title: string;
  color: string;
  count: number;
  children: React.ReactNode;
}

export function KanbanColumn({
  id,
  title,
  color,
  count,
  children,
}: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({
    id,
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col w-72 shrink-0 rounded-lg bg-muted/30 border",
        isOver && "border-primary bg-primary/5"
      )}
    >
      {/* Column header */}
      <div className="flex items-center gap-2 p-3 border-b">
        <div
          className="h-3 w-3 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <h3 className="font-medium text-sm truncate">{title}</h3>
        <span className="text-xs text-muted-foreground ml-auto">
          {count}
        </span>
      </div>

      {/* Cards container */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-2 min-h-[100px]">
          {children}
        </div>
      </ScrollArea>
    </div>
  );
}

