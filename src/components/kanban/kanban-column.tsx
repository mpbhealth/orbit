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
  isMobile?: boolean;
}

export function KanbanColumn({
  id,
  title,
  color,
  count,
  children,
  isMobile = false,
}: KanbanColumnProps) {
  const { isOver, setNodeRef } = useDroppable({
    id,
  });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col shrink-0 rounded-lg bg-muted/30 border",
        // Responsive width
        isMobile ? "w-[85vw] max-w-[320px]" : "w-72",
        // Drop target styling
        isOver && "border-primary bg-primary/5"
      )}
    >
      {/* Column header */}
      <div className={cn(
        "flex items-center gap-2 p-3 border-b",
        // Touch-friendly header on mobile
        isMobile && "py-4"
      )}>
        <div
          className="h-3 w-3 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
        <h3 className="font-medium text-sm truncate">{title}</h3>
        <span className="text-xs text-muted-foreground ml-auto bg-muted px-2 py-0.5 rounded-full">
          {count}
        </span>
      </div>

      {/* Cards container */}
      <ScrollArea className={cn(
        "flex-1",
        // Limit height on mobile to encourage horizontal scrolling between columns
        isMobile && "max-h-[60vh]"
      )}>
        <div className={cn(
          "p-2 space-y-2 min-h-[100px]",
          // Larger spacing for touch on mobile
          isMobile && "p-3 space-y-3"
        )}>
          {children}
        </div>
      </ScrollArea>
    </div>
  );
}
