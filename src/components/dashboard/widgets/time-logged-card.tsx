"use client";

import { useState, useEffect } from "react";
import { Clock, TrendingUp, TrendingDown } from "lucide-react";
import { useSupabaseClient } from "@/providers/supabase-provider";

interface TimeLoggedCardProps {
  workspaceId: string;
  boardId?: string;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function TimeLoggedCard({ workspaceId, boardId }: TimeLoggedCardProps) {
  const supabase = useSupabaseClient();
  const [thisWeekMinutes, setThisWeekMinutes] = useState(0);
  const [lastWeekMinutes, setLastWeekMinutes] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTimeData = async () => {
      setIsLoading(true);

      const now = new Date();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const startOfLastWeek = new Date(startOfWeek);
      startOfLastWeek.setDate(startOfLastWeek.getDate() - 7);

      // Build query for this week
      const thisWeekQuery = supabase
        .from("time_entries")
        .select("duration_minutes, item:board_items!inner(board_id, boards!inner(workspace_id))")
        .gte("started_at", startOfWeek.toISOString())
        .eq("is_running", false);

      const lastWeekQuery = supabase
        .from("time_entries")
        .select("duration_minutes, item:board_items!inner(board_id, boards!inner(workspace_id))")
        .gte("started_at", startOfLastWeek.toISOString())
        .lt("started_at", startOfWeek.toISOString())
        .eq("is_running", false);

      const [thisWeekRes, lastWeekRes] = await Promise.all([
        thisWeekQuery,
        lastWeekQuery,
      ]);

      // Filter by workspace and optionally board
      const filterEntries = (entries: any[]) => {
        return entries.filter((e) => {
          const ws = e.item?.boards?.workspace_id;
          const bId = e.item?.board_id;
          if (boardId) {
            return bId === boardId;
          }
          return ws === workspaceId;
        });
      };

      const thisWeekFiltered = filterEntries(thisWeekRes.data || []);
      const lastWeekFiltered = filterEntries(lastWeekRes.data || []);

      setThisWeekMinutes(
        thisWeekFiltered.reduce((sum, e) => sum + e.duration_minutes, 0)
      );
      setLastWeekMinutes(
        lastWeekFiltered.reduce((sum, e) => sum + e.duration_minutes, 0)
      );

      setIsLoading(false);
    };

    fetchTimeData();
  }, [supabase, workspaceId, boardId]);

  const percentChange =
    lastWeekMinutes > 0
      ? Math.round(((thisWeekMinutes - lastWeekMinutes) / lastWeekMinutes) * 100)
      : thisWeekMinutes > 0
      ? 100
      : 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[120px]">
        <div className="animate-pulse bg-muted rounded h-16 w-32" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-lg bg-primary/10">
          <Clock className="h-6 w-6 text-primary" />
        </div>
        <div>
          <p className="text-3xl font-bold">{formatDuration(thisWeekMinutes)}</p>
          <p className="text-sm text-muted-foreground">This week</p>
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm">
        {percentChange > 0 ? (
          <div className="flex items-center text-green-600">
            <TrendingUp className="h-4 w-4 mr-1" />
            +{percentChange}%
          </div>
        ) : percentChange < 0 ? (
          <div className="flex items-center text-red-500">
            <TrendingDown className="h-4 w-4 mr-1" />
            {percentChange}%
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
        <span className="text-muted-foreground">vs last week</span>
      </div>

      <p className="text-xs text-muted-foreground">
        Last week: {formatDuration(lastWeekMinutes)}
      </p>
    </div>
  );
}

