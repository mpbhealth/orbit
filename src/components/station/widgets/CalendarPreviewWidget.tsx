"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Calendar, Clock, ChevronRight, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import Link from "next/link";
import { format, isToday, isTomorrow, addDays } from "date-fns";

interface CalendarPreviewWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

interface CalendarEvent {
  id: string;
  name: string;
  due_date: string;
  board_name: string;
}

export function CalendarPreviewWidget({ workspaceId }: CalendarPreviewWidgetProps) {
  const supabase = useSupabaseClient();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadEvents() {
      setIsLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const today = format(new Date(), "yyyy-MM-dd");
        const nextWeek = format(addDays(new Date(), 7), "yyyy-MM-dd");

        const { data, error } = await supabase
          .from("board_items")
          .select(`
            id,
            name,
            due_date,
            boards!inner(name, workspace_id)
          `)
          .eq("boards.workspace_id", workspaceId)
          .gte("due_date", today)
          .lte("due_date", nextWeek)
          .is("deleted_at", null)
          .order("due_date", { ascending: true })
          .limit(5);

        if (error) throw error;

        const calendarEvents = (data || []).map((item: any) => ({
          id: item.id,
          name: item.name,
          due_date: item.due_date,
          board_name: item.boards?.name || "",
        }));

        setEvents(calendarEvents);
      } catch (error) {
        console.error("Error loading calendar events:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadEvents();
  }, [supabase, workspaceId]);

  const getDateLabel = (dateStr: string) => {
    const date = new Date(dateStr);
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    return format(date, "EEE, MMM d");
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-muted animate-pulse">
            <div className="w-12 h-12 rounded-lg bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-muted rounded" />
              <div className="h-3 w-1/2 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-8">
        <div className="w-12 h-12 rounded-full bg-violet-500/10 flex items-center justify-center mb-3">
          <CalendarDays className="w-6 h-6 text-violet-600 dark:text-violet-400" />
        </div>
        <p className="text-foreground font-medium">Nothing scheduled</p>
        <p className="text-sm text-muted-foreground">No upcoming items this week</p>
      </div>
    );
  }

  // Group by date
  const groupedEvents = events.reduce((acc, event) => {
    const label = getDateLabel(event.due_date);
    if (!acc[label]) acc[label] = [];
    acc[label].push(event);
    return acc;
  }, {} as Record<string, CalendarEvent[]>);

  return (
    <div className="space-y-4">
      {Object.entries(groupedEvents).map(([dateLabel, dayEvents], groupIndex) => (
        <div key={dateLabel}>
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            <span className={cn(
              "text-sm font-medium",
              dateLabel === "Today" ? "text-cyan-700 dark:text-cyan-400" : 
              dateLabel === "Tomorrow" ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
            )}>
              {dateLabel}
            </span>
          </div>
          <div className="space-y-2 pl-6">
            {dayEvents.map((event, index) => (
              <motion.div
                key={event.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: (groupIndex * 0.1) + (index * 0.05) }}
                className={cn(
                  "flex items-center gap-3 p-2 rounded-lg",
                  "bg-muted/40 hover:bg-muted/70",
                  "transition-all group"
                )}
              >
                <div className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground truncate">{event.name}</p>
                  <p className="text-xs text-muted-foreground">{event.board_name}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ))}

      {/* View Calendar Link */}
      <Link
        href={`/workspaces/${workspaceId}/calendar`}
        className={cn(
          "flex items-center justify-center gap-2 p-3 rounded-xl",
          "text-sm text-muted-foreground hover:text-foreground",
          "hover:bg-muted/40 transition-all"
        )}
      >
        Open Calendar
        <ChevronRight className="w-4 h-4" />
      </Link>
    </div>
  );
}




