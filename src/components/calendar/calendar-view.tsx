"use client";

import { useState, useMemo } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
  isToday,
  parseISO,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils/cn";
import { updateItem } from "@/lib/actions/items";
import type { ItemWithCells } from "@/types/app.types";

interface CalendarViewProps {
  items: ItemWithCells[];
  boardId: string;
  canEdit?: boolean;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarView({ items, boardId, canEdit = false }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<"month" | "week">("month");

  // Get calendar days based on view
  const calendarDays = useMemo(() => {
    if (view === "month") {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(currentDate);
      const calendarStart = startOfWeek(monthStart);
      const calendarEnd = endOfWeek(monthEnd);

      return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
    } else {
      const weekStart = startOfWeek(currentDate);
      const weekEnd = endOfWeek(currentDate);
      return eachDayOfInterval({ start: weekStart, end: weekEnd });
    }
  }, [currentDate, view]);

  // Group items by date
  const itemsByDate = useMemo(() => {
    const grouped: Record<string, ItemWithCells[]> = {};
    
    items.forEach((item) => {
      if (item.due_date) {
        const dateKey = format(parseISO(item.due_date), "yyyy-MM-dd");
        if (!grouped[dateKey]) {
          grouped[dateKey] = [];
        }
        grouped[dateKey].push(item);
      }
    });

    return grouped;
  }, [items]);

  const goToPreviousPeriod = () => {
    setCurrentDate((prev) =>
      view === "month" ? subMonths(prev, 1) : subMonths(prev, 0.25)
    );
  };

  const goToNextPeriod = () => {
    setCurrentDate((prev) =>
      view === "month" ? addMonths(prev, 1) : addMonths(prev, 0.25)
    );
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  return (
    <div className="h-full flex flex-col">
      {/* Calendar header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-semibold">
            {format(currentDate, "MMMM yyyy")}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center rounded-lg border bg-muted/50 p-1">
            <Button
              variant={view === "month" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setView("month")}
              className={cn(view === "month" && "bg-background shadow-sm")}
            >
              Month
            </Button>
            <Button
              variant={view === "week" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setView("week")}
              className={cn(view === "week" && "bg-background shadow-sm")}
            >
              Week
            </Button>
          </div>

          {/* Navigation */}
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button variant="outline" size="icon" onClick={goToPreviousPeriod}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={goToNextPeriod}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="flex-1 border rounded-lg overflow-hidden">
        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b bg-muted/50">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="px-2 py-2 text-center text-sm font-medium text-muted-foreground"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar days */}
        <div className="grid grid-cols-7 flex-1">
          {calendarDays.map((day, index) => {
            const dateKey = format(day, "yyyy-MM-dd");
            const dayItems = itemsByDate[dateKey] || [];
            const isCurrentMonth = isSameMonth(day, currentDate);
            const isCurrentDay = isToday(day);

            return (
              <div
                key={index}
                className={cn(
                  "min-h-[100px] border-b border-r p-1",
                  !isCurrentMonth && "bg-muted/30",
                  view === "week" && "min-h-[300px]"
                )}
                onDragOver={(event) => {
                  if (canEdit) event.preventDefault();
                }}
                onDrop={async (event) => {
                  if (!canEdit) return;
                  event.preventDefault();
                  const itemId = event.dataTransfer.getData("text/item-id");
                  if (!itemId) return;
                  await updateItem(itemId, { due_date: dateKey });
                }}
              >
                {/* Day number */}
                <div className="flex items-center justify-center mb-1">
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full text-sm",
                      isCurrentDay &&
                        "bg-primary text-primary-foreground font-medium",
                      !isCurrentMonth && "text-muted-foreground"
                    )}
                  >
                    {format(day, "d")}
                  </span>
                </div>

                {/* Items */}
                <ScrollArea className="h-[calc(100%-32px)]">
                  <div className="space-y-1">
                    {dayItems.slice(0, view === "month" ? 3 : 10).map((item) => (
                      <div
                        key={item.id}
                        draggable={canEdit}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/item-id", item.id);
                        }}
                        className="px-1.5 py-0.5 rounded text-xs bg-primary/10 text-primary truncate cursor-pointer hover:bg-primary/20 transition-colors"
                        title={item.name}
                      >
                        {item.name}
                      </div>
                    ))}
                    {view === "month" && dayItems.length > 3 && (
                      <span className="text-xs text-muted-foreground px-1.5">
                        +{dayItems.length - 3} more
                      </span>
                    )}
                  </div>
                </ScrollArea>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

