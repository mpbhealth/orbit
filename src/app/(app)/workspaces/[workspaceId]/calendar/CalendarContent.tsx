"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  CalendarDays,
  GanttChart,
  Filter,
  Clock,
  User,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  isPast,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  differenceInDays,
  startOfDay,
  parseISO,
} from "date-fns";

interface Board {
  id: string;
  name: string;
}

interface Item {
  id: string;
  name: string;
  assignee_id: string | null;
  due_date: string | null;
  start_date: string | null;
  created_at: string;
  board_id: string;
  group: {
    id: string;
    name: string;
    color: string | null;
  };
  board: {
    id: string;
    name: string;
  };
}

interface StatusCell {
  item_id: string;
  value: any;
}

interface Member {
  user_id: string;
  profile: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface CalendarContentProps {
  workspaceId: string;
  initialData: {
    boards: Board[];
    items: Item[];
    statusCells: StatusCell[];
    members: Member[];
  };
}

type ViewMode = "month" | "week" | "timeline";

const GROUP_COLORS = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-purple-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-indigo-600",
  "bg-orange-600",
];

export function CalendarContent({ workspaceId, initialData }: CalendarContentProps) {
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [selectedBoard, setSelectedBoard] = useState<string | null>(null);

  const { boards, items, statusCells, members } = initialData;

  // Status map
  const statusMap = useMemo(() => {
    const map = new Map<string, string>();
    statusCells.forEach((cell) => {
      if (cell.value && typeof cell.value === "string") {
        map.set(cell.item_id, cell.value.toLowerCase());
      }
    });
    return map;
  }, [statusCells]);

  // Members map
  const membersMap = useMemo(() => {
    const map = new Map<string, Member["profile"]>();
    members.forEach((m) => {
      if (m.profile) {
        map.set(m.user_id, m.profile);
      }
    });
    return map;
  }, [members]);

  // Filter items
  const filteredItems = useMemo(() => {
    let result = items;
    if (selectedBoard) {
      result = result.filter((i) => i.board_id === selectedBoard);
    }
    return result;
  }, [items, selectedBoard]);

  // Navigation
  const goToToday = () => setCurrentDate(new Date());
  const goPrev = () => {
    if (viewMode === "month") {
      setCurrentDate(subMonths(currentDate, 1));
    } else {
      setCurrentDate(subWeeks(currentDate, 1));
    }
  };
  const goNext = () => {
    if (viewMode === "month") {
      setCurrentDate(addMonths(currentDate, 1));
    } else {
      setCurrentDate(addWeeks(currentDate, 1));
    }
  };

  // Get items for a specific date
  const getItemsForDate = (date: Date) => {
    return filteredItems.filter((item) => {
      if (!item.due_date) return false;
      return isSameDay(parseISO(item.due_date), date);
    });
  };

  // Get color for board/group
  const getItemColor = (item: Item) => {
    const groupIndex = boards.findIndex((b) => b.id === item.board_id);
    return GROUP_COLORS[groupIndex % GROUP_COLORS.length];
  };

  const handleItemClick = (item: Item) => {
    router.push(`/workspaces/${workspaceId}/boards/${item.board_id}`);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b bg-card/50 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-primary/10">
              <Calendar className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-semibold">Calendar</h1>
              <p className="text-sm text-muted-foreground">
                Timeline and schedule view
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Board filter */}
            <select
              value={selectedBoard || ""}
              onChange={(e) => setSelectedBoard(e.target.value || null)}
              className="h-9 px-3 rounded-md border bg-background text-sm"
            >
              <option value="">All Boards</option>
              {boards.map((board) => (
                <option key={board.id} value={board.id}>
                  {board.name}
                </option>
              ))}
            </select>

            {/* View mode toggle */}
            <div className="flex border rounded-lg p-1">
              <Button
                variant={viewMode === "month" ? "secondary" : "ghost"}
                size="sm"
                className="gap-1.5"
                onClick={() => setViewMode("month")}
              >
                <CalendarDays className="w-4 h-4" />
                Month
              </Button>
              <Button
                variant={viewMode === "week" ? "secondary" : "ghost"}
                size="sm"
                className="gap-1.5"
                onClick={() => setViewMode("week")}
              >
                <LayoutGrid className="w-4 h-4" />
                Week
              </Button>
              <Button
                variant={viewMode === "timeline" ? "secondary" : "ghost"}
                size="sm"
                className="gap-1.5"
                onClick={() => setViewMode("timeline")}
              >
                <GanttChart className="w-4 h-4" />
                Timeline
              </Button>
            </div>
          </div>
        </div>

        {/* Date Navigation */}
        <div className="flex items-center gap-3 mt-4">
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" onClick={goPrev}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={goNext}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          <span className="font-semibold">
            {viewMode === "month"
              ? format(currentDate, "MMMM yyyy")
              : `Week of ${format(startOfWeek(currentDate), "MMM d")} - ${format(
                  endOfWeek(currentDate),
                  "MMM d, yyyy"
                )}`}
          </span>
        </div>
      </div>

      {/* Calendar Content */}
      <div className="flex-1 overflow-auto">
        {viewMode === "month" && (
          <MonthView
            currentDate={currentDate}
            items={filteredItems}
            statusMap={statusMap}
            membersMap={membersMap}
            getItemColor={getItemColor}
            onItemClick={handleItemClick}
          />
        )}

        {viewMode === "week" && (
          <WeekView
            currentDate={currentDate}
            items={filteredItems}
            statusMap={statusMap}
            membersMap={membersMap}
            getItemColor={getItemColor}
            onItemClick={handleItemClick}
          />
        )}

        {viewMode === "timeline" && (
          <TimelineView
            currentDate={currentDate}
            items={filteredItems}
            statusMap={statusMap}
            membersMap={membersMap}
            getItemColor={getItemColor}
            onItemClick={handleItemClick}
          />
        )}
      </div>
    </div>
  );
}

// Month View Component
function MonthView({
  currentDate,
  items,
  statusMap,
  membersMap,
  getItemColor,
  onItemClick,
}: {
  currentDate: Date;
  items: Item[];
  statusMap: Map<string, string>;
  membersMap: Map<string, Member["profile"]>;
  getItemColor: (item: Item) => string;
  onItemClick: (item: Item) => void;
}) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  const weeks: Date[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }

  const getItemsForDate = (date: Date) => {
    return items.filter((item) => {
      if (!item.due_date) return false;
      return isSameDay(parseISO(item.due_date), date);
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Day headers */}
      <div className="grid grid-cols-7 border-b bg-muted/30">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            className="px-2 py-2 text-center text-xs font-medium text-muted-foreground"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="flex-1 grid grid-rows-5">
        {weeks.map((week, weekIndex) => (
          <div key={weekIndex} className="grid grid-cols-7 border-b last:border-b-0">
            {week.map((day) => {
              const dayItems = getItemsForDate(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isCurrentDay = isToday(day);

              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "min-h-[100px] p-1 border-r last:border-r-0 transition-colors",
                    !isCurrentMonth && "bg-muted/20 text-muted-foreground",
                    isCurrentDay && "bg-primary/5"
                  )}
                >
                  <div
                    className={cn(
                      "w-7 h-7 flex items-center justify-center rounded-full text-sm mb-1",
                      isCurrentDay && "bg-primary text-primary-foreground font-bold"
                    )}
                  >
                    {format(day, "d")}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayItems.slice(0, 3).map((item) => {
                      const status = statusMap.get(item.id) || "";
                      const isDone = status.includes("done") || status.includes("complete");

                      return (
                        <button
                          key={item.id}
                          onClick={() => onItemClick(item)}
                          className={cn(
                            "w-full text-left px-1.5 py-0.5 rounded text-xs truncate text-foreground",
                            getItemColor(item).replace("bg-", "bg-opacity-20 bg-"),
                            isDone && "line-through opacity-50"
                          )}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                    {dayItems.length > 3 && (
                      <div className="text-[10px] text-muted-foreground px-1.5">
                        +{dayItems.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// Week View Component
function WeekView({
  currentDate,
  items,
  statusMap,
  membersMap,
  getItemColor,
  onItemClick,
}: {
  currentDate: Date;
  items: Item[];
  statusMap: Map<string, string>;
  membersMap: Map<string, Member["profile"]>;
  getItemColor: (item: Item) => string;
  onItemClick: (item: Item) => void;
}) {
  const weekStart = startOfWeek(currentDate);
  const weekEnd = endOfWeek(currentDate);
  const days = eachDayOfInterval({ start: weekStart, end: weekEnd });

  const getItemsForDate = (date: Date) => {
    return items.filter((item) => {
      if (!item.due_date) return false;
      return isSameDay(parseISO(item.due_date), date);
    });
  };

  return (
    <div className="h-full grid grid-cols-7">
      {days.map((day) => {
        const dayItems = getItemsForDate(day);
        const isCurrentDay = isToday(day);

        return (
          <div key={day.toISOString()} className="border-r last:border-r-0 flex flex-col">
            {/* Day header */}
            <div
              className={cn(
                "p-3 border-b text-center",
                isCurrentDay && "bg-primary/5"
              )}
            >
              <div className="text-xs text-muted-foreground">
                {format(day, "EEE")}
              </div>
              <div
                className={cn(
                  "text-2xl font-semibold",
                  isCurrentDay && "text-primary"
                )}
              >
                {format(day, "d")}
              </div>
            </div>

            {/* Day items */}
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-2">
                {dayItems.map((item) => {
                  const status = statusMap.get(item.id) || "";
                  const isDone = status.includes("done") || status.includes("complete");
                  const assignee = item.assignee_id ? membersMap.get(item.assignee_id) : null;

                  return (
                    <button
                      key={item.id}
                      onClick={() => onItemClick(item)}
                      className={cn(
                        "w-full p-2 rounded-lg text-left border transition-all hover:shadow-md",
                        isDone && "opacity-50"
                      )}
                    >
                      <div className="flex items-start gap-2">
                        <div
                          className={cn(
                            "w-1 h-full min-h-[40px] rounded-full flex-shrink-0",
                            getItemColor(item)
                          )}
                        />
                        <div className="flex-1 min-w-0">
                          <div
                            className={cn(
                              "text-sm font-medium truncate",
                              isDone && "line-through"
                            )}
                          >
                            {item.name}
                          </div>
                          <div className="text-xs text-muted-foreground truncate mt-0.5">
                            {item.board.name}
                          </div>
                          {assignee && (
                            <div className="flex items-center gap-1 mt-1">
                              <Avatar className="h-4 w-4">
                                <AvatarImage src={assignee.avatar_url || undefined} />
                                <AvatarFallback className="text-[8px]">
                                  {assignee.full_name?.[0]}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-[10px] text-muted-foreground">
                                {assignee.full_name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {dayItems.length === 0 && (
                  <div className="text-center py-4 text-xs text-muted-foreground">
                    No items
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        );
      })}
    </div>
  );
}

// Timeline/Gantt View Component
function TimelineView({
  currentDate,
  items,
  statusMap,
  membersMap,
  getItemColor,
  onItemClick,
}: {
  currentDate: Date;
  items: Item[];
  statusMap: Map<string, string>;
  membersMap: Map<string, Member["profile"]>;
  getItemColor: (item: Item) => string;
  onItemClick: (item: Item) => void;
}) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Group items by board
  const itemsByBoard = useMemo(() => {
    const grouped = new Map<string, { board: Item["board"]; items: Item[] }>();
    items.forEach((item) => {
      if (!grouped.has(item.board_id)) {
        grouped.set(item.board_id, { board: item.board, items: [] });
      }
      grouped.get(item.board_id)!.items.push(item);
    });
    return Array.from(grouped.values());
  }, [items]);

  const getItemPosition = (item: Item) => {
    if (!item.due_date) return null;
    const dueDate = parseISO(item.due_date);
    const startDate = item.start_date ? parseISO(item.start_date) : dueDate;

    const startDiff = differenceInDays(startDate, monthStart);
    const duration = differenceInDays(dueDate, startDate) + 1;

    return {
      left: Math.max(0, startDiff),
      width: Math.min(days.length - Math.max(0, startDiff), duration + Math.min(0, startDiff)),
    };
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header with dates */}
      <div className="border-b bg-muted/30 sticky top-0 z-10">
        <div className="flex">
          <div className="w-48 flex-shrink-0 p-2 border-r font-medium text-sm">
            Items
          </div>
          <div className="flex-1 overflow-x-auto">
            <div className="flex min-w-max">
              {days.map((day) => (
                <div
                  key={day.toISOString()}
                  className={cn(
                    "w-8 flex-shrink-0 text-center py-2 text-xs border-r",
                    isToday(day) && "bg-primary/10 font-bold text-primary"
                  )}
                >
                  {format(day, "d")}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Timeline content */}
      <ScrollArea className="flex-1">
        <div className="min-w-max">
          {itemsByBoard.map(({ board, items: boardItems }, boardIndex) => (
            <div key={board.id} className="border-b">
              {/* Board header */}
              <div className="flex bg-muted/20">
                <div className="w-48 flex-shrink-0 p-2 border-r">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-2 h-2 rounded-full",
                        GROUP_COLORS[boardIndex % GROUP_COLORS.length]
                      )}
                    />
                    <span className="font-medium text-sm">{board.name}</span>
                    <Badge variant="secondary" className="ml-auto h-5 text-xs">
                      {boardItems.length}
                    </Badge>
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex min-w-max">
                    {days.map((day) => (
                      <div
                        key={day.toISOString()}
                        className={cn(
                          "w-8 flex-shrink-0 border-r h-8",
                          isToday(day) && "bg-primary/5"
                        )}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Board items */}
              {boardItems.map((item) => {
                const position = getItemPosition(item);
                const status = statusMap.get(item.id) || "";
                const isDone = status.includes("done") || status.includes("complete");
                const assignee = item.assignee_id ? membersMap.get(item.assignee_id) : null;

                return (
                  <div key={item.id} className="flex hover:bg-muted/30">
                    <div className="w-48 flex-shrink-0 p-2 border-r">
                      <button
                        onClick={() => onItemClick(item)}
                        className={cn(
                          "text-left text-sm truncate hover:text-primary transition-colors",
                          isDone && "line-through text-muted-foreground"
                        )}
                      >
                        {item.name}
                      </button>
                    </div>
                    <div className="flex-1 relative">
                      <div className="flex min-w-max h-8">
                        {days.map((day) => (
                          <div
                            key={day.toISOString()}
                            className={cn(
                              "w-8 flex-shrink-0 border-r",
                              isToday(day) && "bg-primary/5"
                            )}
                          />
                        ))}
                      </div>
                      {position && position.width > 0 && (
                        <div
                          className={cn(
                            "absolute top-1 h-6 rounded flex items-center px-1.5 cursor-pointer transition-opacity",
                            getItemColor(item),
                            isDone && "opacity-50"
                          )}
                          style={{
                            left: `${position.left * 32}px`,
                            width: `${position.width * 32 - 4}px`,
                          }}
                          onClick={() => onItemClick(item)}
                        >
                          <span className="text-[10px] text-white font-medium truncate">
                            {item.name}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {itemsByBoard.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Calendar className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="font-medium">No items with due dates</p>
              <p className="text-sm">Add due dates to your items to see them on the timeline</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

