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
import { contrastText } from "@/lib/utils/contrast";
import { getBoardBlockEdgesAction, updateCell, updateItem } from "@/lib/actions/items";
import { criticalPathIds } from "@/lib/gantt/critical-path";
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
  const [edges, setEdges] = useState<Array<{ sourceId: string; targetId: string }>>([]);
  const [dateDrafts, setDateDrafts] = useState<Record<string, { start: string; due: string }>>({});
  const dateDraftsRef = useRef(dateDrafts);
  dateDraftsRef.current = dateDrafts;
  const [resizing, setResizing] = useState<{
    itemId: string;
    edge: "start" | "end";
    originX: number;
    start: string;
    due: string;
  } | null>(null);

  useEffect(() => {
    void getBoardBlockEdgesAction(board.id).then(setEdges);
  }, [board.id]);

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

  const datedItems = useMemo(() => {
    return items
      .map((item) => {
        const draft = dateDrafts[item.id];
        return {
          ...item,
          start_date: draft?.start ?? item.start_date,
          due_date: draft?.due ?? item.due_date,
        };
      })
      .filter((item) => item.due_date || item.start_date);
  }, [items, dateDrafts]);

  const criticalIds = useMemo(
    () =>
      criticalPathIds(
        datedItems.map((item) => ({
          id: item.id,
          start: item.start_date,
          due: item.due_date,
        })),
        edges
      ),
    [datedItems, edges]
  );

  const dateFromDelta = (base: Date, deltaX: number) => {
    const colWidth = COLUMN_WIDTH[zoomLevel];
    const days =
      zoomLevel === "day"
        ? Math.round(deltaX / colWidth)
        : zoomLevel === "week"
          ? Math.round((deltaX / colWidth) * 7)
          : Math.round((deltaX / colWidth) * 30);
    return format(addDays(base, days), "yyyy-MM-dd");
  };

  useEffect(() => {
    if (!resizing || !canEdit) return;
    const onMove = (event: PointerEvent) => {
      const deltaX = event.clientX - resizing.originX;
      if (resizing.edge === "start") {
        const nextStart = dateFromDelta(parseISO(resizing.start), deltaX);
        if (nextStart <= resizing.due) {
          setDateDrafts((current) => ({
            ...current,
            [resizing.itemId]: { start: nextStart, due: resizing.due },
          }));
        }
        return;
      }
      const nextDue = dateFromDelta(parseISO(resizing.due), deltaX);
      if (nextDue >= resizing.start) {
        setDateDrafts((current) => ({
          ...current,
          [resizing.itemId]: { start: resizing.start, due: nextDue },
        }));
      }
    };
    const onUp = async () => {
      const draft = dateDraftsRef.current[resizing.itemId] ?? {
        start: resizing.start,
        due: resizing.due,
      };
      setResizing(null);
      await updateItem(resizing.itemId, { start_date: draft.start, due_date: draft.due });
      const timelineColumn = board.columns.find((column) => column.type === "timeline");
      if (timelineColumn) {
        await updateCell(resizing.itemId, timelineColumn.id, {
          start: draft.start,
          end: draft.due,
        });
      }
      setDateDrafts((current) => {
        const next = { ...current };
        delete next[resizing.itemId];
        return next;
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [resizing, canEdit, items, board.columns, zoomLevel]);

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
            {datedItems.map((item, index) => {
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
            {datedItems.length === 0 && (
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
            <div className="relative" style={{ height: datedItems.length * ROW_HEIGHT }}>
            {datedItems.map((item) => {
              const barStyle = getBarStyle(item);
              const color = getBarColor(item);
              const onCritical = criticalIds.has(item.id);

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
                        onDragOver={(event) => {
                          if (canEdit) event.preventDefault();
                        }}
                        onDrop={async (event) => {
                          if (!canEdit) return;
                          event.preventDefault();
                          const itemId = event.dataTransfer.getData("text/item-id");
                          if (!itemId) return;
                          const date = format(col.date, "yyyy-MM-dd");
                          const dragged = items.find((entry) => entry.id === itemId);
                          const start =
                            dragged?.start_date && dragged.start_date <= date
                              ? dragged.start_date
                              : date;
                          await updateItem(itemId, { due_date: date, start_date: start });
                          const timelineColumn = board.columns.find((column) => column.type === "timeline");
                          if (timelineColumn) {
                            await updateCell(itemId, timelineColumn.id, { start, end: date });
                          }
                        }}
                      />
                    ))}
                  </div>

                  {/* Item bar */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={cn(
                          "absolute top-2 h-6 rounded cursor-pointer transition-all hover:shadow-md",
                          onCritical && "ring-2 ring-amber-400"
                        )}
                        style={{
                          left: barStyle.left,
                          width: barStyle.width,
                          backgroundColor: color,
                          color: contrastText(color),
                        }}
                        draggable={canEdit && !resizing}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/item-id", item.id);
                        }}
                        onClick={() => onItemClick?.(item)}
                      >
                        {canEdit && (
                          <button
                            type="button"
                            aria-label="Resize start"
                            className="absolute left-0 top-0 h-full w-1.5 cursor-ew-resize rounded-l bg-foreground/40"
                            onPointerDown={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              const start = item.start_date || item.due_date;
                              const due = item.due_date || item.start_date;
                              if (!start || !due) return;
                              setResizing({
                                itemId: item.id,
                                edge: "start",
                                originX: event.clientX,
                                start,
                                due,
                              });
                            }}
                          />
                        )}
                        <span className="px-2 text-xs font-medium truncate block leading-6">
                          {item.name}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            aria-label="Resize end"
                            className="absolute right-0 top-0 h-full w-1.5 cursor-ew-resize rounded-r bg-foreground/40"
                            onPointerDown={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              const start = item.start_date || item.due_date;
                              const due = item.due_date || item.start_date;
                              if (!start || !due) return;
                              setResizing({
                                itemId: item.id,
                                edge: "end",
                                originX: event.clientX,
                                start,
                                due,
                              });
                            }}
                          />
                        )}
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
            {datedItems.length > 0 && (
              <svg
                className="pointer-events-none absolute inset-0"
                width={totalWidth}
                height={datedItems.length * ROW_HEIGHT}
              >
                <defs>
                  <marker
                    id="gantt-arrow"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,0 L8,4 L0,8 Z" className="fill-muted-foreground/70" />
                  </marker>
                  <marker
                    id="gantt-arrow-critical"
                    markerWidth="8"
                    markerHeight="8"
                    refX="7"
                    refY="4"
                    orient="auto"
                  >
                    <path d="M0,0 L8,4 L0,8 Z" fill="#f59e0b" />
                  </marker>
                </defs>
                {edges.map((edge) => {
                  const sourceIndex = datedItems.findIndex((item) => item.id === edge.sourceId);
                  const targetIndex = datedItems.findIndex((item) => item.id === edge.targetId);
                  if (sourceIndex < 0 || targetIndex < 0) return null;
                  const source = getBarStyle(datedItems[sourceIndex]);
                  const target = getBarStyle(datedItems[targetIndex]);
                  const x1 = source.left + source.width;
                  const y1 = sourceIndex * ROW_HEIGHT + ROW_HEIGHT / 2;
                  const x2 = target.left;
                  const y2 = targetIndex * ROW_HEIGHT + ROW_HEIGHT / 2;
                  const mid = (x1 + x2) / 2;
                  const critical = criticalIds.has(edge.sourceId) && criticalIds.has(edge.targetId);
                  return (
                    <path
                      key={`${edge.sourceId}-${edge.targetId}`}
                      d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                      fill="none"
                      stroke={critical ? "#f59e0b" : "currentColor"}
                      strokeWidth={critical ? 2 : 1.25}
                      className={critical ? "" : "text-muted-foreground/60"}
                      markerEnd={critical ? "url(#gantt-arrow-critical)" : "url(#gantt-arrow)"}
                    />
                  );
                })}
              </svg>
            )}
            </div>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>

      {/* Legend */}
      <div className="px-4 py-2 border-t bg-muted/30 text-xs text-muted-foreground">
        <span>
          {datedItems.length} item{datedItems.length !== 1 ? "s" : ""} with dates
          {criticalIds.size > 0 ? ` · ${criticalIds.size} on the critical path` : ""}
        </span>
      </div>
    </div>
  );
}




