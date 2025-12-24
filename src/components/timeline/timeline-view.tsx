"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
  addDays,
  addWeeks,
  addMonths,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  eachWeekOfInterval,
  format,
  differenceInDays,
  isWeekend,
  parseISO,
  isSameDay,
  isWithinInterval,
  isBefore,
  isAfter,
} from "date-fns";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils/cn";
import type { ItemWithCells, BoardWithGroups } from "@/types/app.types";
import type { Profile } from "@/types/database.types";

interface TimelineViewProps {
  board: BoardWithGroups;
  items: ItemWithCells[];
  members: Profile[];
  canEdit: boolean;
  onItemClick?: (item: ItemWithCells) => void;
}

type ZoomLevel = "day" | "week" | "month";

const COLUMN_WIDTH = {
  day: 40,
  week: 100,
  month: 150,
};

const ROW_HEIGHT = 40;
const HEADER_HEIGHT = 60;

export function TimelineView({
  board,
  items,
  members,
  canEdit,
  onItemClick,
}: TimelineViewProps) {
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>("week");
  const [viewStart, setViewStart] = useState(() => {
    const today = new Date();
    return startOfWeek(today);
  });
  const scrollRef = useRef<HTMLDivElement>(null);

  // Calculate date range based on items
  const dateRange = useMemo(() => {
    let minDate = new Date();
    let maxDate = addMonths(new Date(), 3);

    items.forEach((item) => {
      if (item.start_date) {
        const start = parseISO(item.start_date);
        if (isBefore(start, minDate)) minDate = start;
      }
      if (item.due_date) {
        const end = parseISO(item.due_date);
        if (isAfter(end, maxDate)) maxDate = end;
      }
    });

    return { start: startOfWeek(minDate), end: endOfMonth(maxDate) };
  }, [items]);

  // Generate columns based on zoom level
  const columns = useMemo(() => {
    const cols: { date: Date; label: string; isToday: boolean; isWeekend: boolean }[] = [];
    const today = new Date();
    
    let current = viewStart;
    const viewEnd = addMonths(viewStart, zoomLevel === "month" ? 6 : 3);

    while (isBefore(current, viewEnd)) {
      cols.push({
        date: current,
        label: format(current, zoomLevel === "day" ? "d" : zoomLevel === "week" ? "MMM d" : "MMM yyyy"),
        isToday: isSameDay(current, today),
        isWeekend: isWeekend(current),
      });

      if (zoomLevel === "day") {
        current = addDays(current, 1);
      } else if (zoomLevel === "week") {
        current = addWeeks(current, 1);
      } else {
        current = addMonths(current, 1);
      }
    }

    return cols;
  }, [viewStart, zoomLevel]);

  // Get items with dates
  const itemsWithDates = useMemo(() => {
    return items.filter((item) => item.due_date || item.start_date);
  }, [items]);

  // Calculate bar position for an item
  const getBarStyle = (item: ItemWithCells) => {
    const startDate = item.start_date
      ? parseISO(item.start_date)
      : item.due_date
      ? parseISO(item.due_date)
      : new Date();
    const endDate = item.due_date
      ? parseISO(item.due_date)
      : item.start_date
      ? addDays(parseISO(item.start_date), 1)
      : addDays(new Date(), 1);

    const colWidth = COLUMN_WIDTH[zoomLevel];
    const daysFromStart = differenceInDays(startDate, viewStart);
    const duration = Math.max(1, differenceInDays(endDate, startDate) + 1);

    // Adjust for zoom level
    let left: number;
    let width: number;

    if (zoomLevel === "day") {
      left = daysFromStart * colWidth;
      width = duration * colWidth - 4;
    } else if (zoomLevel === "week") {
      left = (daysFromStart / 7) * colWidth;
      width = (duration / 7) * colWidth - 4;
    } else {
      left = (daysFromStart / 30) * colWidth;
      width = (duration / 30) * colWidth - 4;
    }

    return {
      left: Math.max(0, left),
      width: Math.max(24, width),
    };
  };

  // Get color for item based on status
  const getBarColor = (item: ItemWithCells) => {
    const statusColumn = board.columns.find((c) => c.key === "status");
    if (!statusColumn) return "#6b7280";

    const statusCell = item.cells[statusColumn.id];
    const optionId = (statusCell?.value as { optionId?: string })?.optionId;
    const options = (statusColumn.config as { options?: Array<{ id: string; color: string }> })?.options || [];
    const option = options.find((o) => o.id === optionId);

    return option?.color || "#6b7280";
  };

  // Navigation handlers
  const navigateBack = () => {
    if (zoomLevel === "day") {
      setViewStart(addDays(viewStart, -7));
    } else if (zoomLevel === "week") {
      setViewStart(addWeeks(viewStart, -4));
    } else {
      setViewStart(addMonths(viewStart, -1));
    }
  };

  const navigateForward = () => {
    if (zoomLevel === "day") {
      setViewStart(addDays(viewStart, 7));
    } else if (zoomLevel === "week") {
      setViewStart(addWeeks(viewStart, 4));
    } else {
      setViewStart(addMonths(viewStart, 1));
    }
  };

  const goToToday = () => {
    setViewStart(startOfWeek(new Date()));
  };

  const totalWidth = columns.length * COLUMN_WIDTH[zoomLevel];

  return (
    <div className="h-full flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-background">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={navigateBack}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button variant="outline" size="sm" onClick={navigateForward}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground ml-2">
            {format(viewStart, "MMM yyyy")}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Select value={zoomLevel} onValueChange={(v) => setZoomLevel(v as ZoomLevel)}>
            <SelectTrigger className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Day</SelectItem>
              <SelectItem value="week">Week</SelectItem>
              <SelectItem value="month">Month</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Timeline content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Item names sidebar */}
        <div className="w-64 shrink-0 border-r bg-muted/30">
          <div className="h-[60px] border-b px-4 flex items-center font-medium text-sm">
            Items
          </div>
          <ScrollArea className="h-[calc(100%-60px)]">
            {itemsWithDates.map((item, index) => {
              const assignee = members.find((m) => m.id === item.assignee_id);
              return (
                <div
                  key={item.id}
                  className="h-10 px-4 flex items-center gap-2 border-b hover:bg-muted/50 cursor-pointer"
                  onClick={() => onItemClick?.(item)}
                >
                  {assignee && (
                    <Avatar className="h-5 w-5">
                      <AvatarImage src={assignee.avatar_url || undefined} />
                      <AvatarFallback className="text-[10px]">
                        {assignee.full_name?.charAt(0) || "?"}
                      </AvatarFallback>
                    </Avatar>
                  )}
                  <span className="text-sm truncate">{item.name}</span>
                </div>
              );
            })}
            {itemsWithDates.length === 0 && (
              <div className="p-4 text-sm text-muted-foreground text-center">
                No items with dates
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Timeline grid */}
        <ScrollArea className="flex-1" ref={scrollRef}>
          <div style={{ width: totalWidth, minWidth: "100%" }}>
            {/* Header with dates */}
            <div
              className="flex border-b bg-muted/30 sticky top-0 z-10"
              style={{ height: HEADER_HEIGHT }}
            >
              {columns.map((col, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex items-center justify-center text-xs font-medium border-r shrink-0",
                    col.isToday && "bg-primary/10",
                    col.isWeekend && zoomLevel === "day" && "bg-muted/50"
                  )}
                  style={{ width: COLUMN_WIDTH[zoomLevel] }}
                >
                  {col.label}
                </div>
              ))}
            </div>

            {/* Item rows */}
            {itemsWithDates.map((item) => {
              const barStyle = getBarStyle(item);
              const color = getBarColor(item);

              return (
                <div
                  key={item.id}
                  className="relative border-b"
                  style={{ height: ROW_HEIGHT }}
                >
                  {/* Grid columns */}
                  <div className="absolute inset-0 flex">
                    {columns.map((col, i) => (
                      <div
                        key={i}
                        className={cn(
                          "border-r shrink-0",
                          col.isToday && "bg-primary/5",
                          col.isWeekend && zoomLevel === "day" && "bg-muted/30"
                        )}
                        style={{ width: COLUMN_WIDTH[zoomLevel] }}
                      />
                    ))}
                  </div>

                  {/* Item bar */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={cn(
                          "absolute top-2 h-6 rounded cursor-pointer transition-all hover:shadow-md"
                        )}
                        style={{
                          left: barStyle.left,
                          width: barStyle.width,
                          backgroundColor: color,
                        }}
                        onClick={() => onItemClick?.(item)}
                      >
                        <span className="px-2 text-xs text-white font-medium truncate block leading-6">
                          {item.name}
                        </span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="space-y-1">
                        <p className="font-medium">{item.name}</p>
                        {item.start_date && (
                          <p className="text-xs text-muted-foreground">
                            Start: {format(parseISO(item.start_date), "MMM d, yyyy")}
                          </p>
                        )}
                        {item.due_date && (
                          <p className="text-xs text-muted-foreground">
                            Due: {format(parseISO(item.due_date), "MMM d, yyyy")}
                          </p>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </div>
              );
            })}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-t bg-muted/30 text-xs text-muted-foreground">
        <span>
          {itemsWithDates.length} item{itemsWithDates.length !== 1 ? "s" : ""} with dates
        </span>
      </div>
    </div>
  );
}




