"use client";

import { useState, useEffect } from "react";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils/cn";

interface WorkloadChartProps {
  workspaceId: string;
  boardId?: string;
}

interface MemberWorkload {
  id: string;
  name: string;
  avatarUrl: string | null;
  itemCount: number;
  timeLoggedMinutes: number;
  overdueCount: number;
}

export function WorkloadChart({ workspaceId, boardId }: WorkloadChartProps) {
  const supabase = useSupabaseClient();
  const [workloads, setWorkloads] = useState<MemberWorkload[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchWorkloads = async () => {
      setIsLoading(true);

      // Get workspace members
      const { data: memberships } = await supabase
        .from("workspace_memberships")
        .select("user_id")
        .eq("workspace_id", workspaceId)
        .eq("status", "active");

      if (!memberships || memberships.length === 0) {
        setWorkloads([]);
        setIsLoading(false);
        return;
      }

      const userIds = memberships.map((m) => m.user_id);

      // Get profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .in("id", userIds);

      // Get items assigned to each user
      let itemsQuery = supabase
        .from("board_items")
        .select("assignee_id, due_date, board_id")
        .in("assignee_id", userIds)
        .is("deleted_at", null);

      if (boardId) {
        itemsQuery = itemsQuery.eq("board_id", boardId);
      }

      const { data: items } = await itemsQuery;

      // Get time entries this week
      const startOfWeek = new Date();
      startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
      startOfWeek.setHours(0, 0, 0, 0);

      const { data: timeEntries } = await supabase
        .from("time_entries")
        .select("user_id, duration_minutes")
        .in("user_id", userIds)
        .gte("started_at", startOfWeek.toISOString())
        .eq("is_running", false);

      const today = new Date().toISOString().split("T")[0];

      // Calculate workloads
      const workloadMap = new Map<string, MemberWorkload>();

      (profiles || []).forEach((profile) => {
        workloadMap.set(profile.id, {
          id: profile.id,
          name: profile.full_name || "Unknown",
          avatarUrl: profile.avatar_url,
          itemCount: 0,
          timeLoggedMinutes: 0,
          overdueCount: 0,
        });
      });

      (items || []).forEach((item) => {
        if (item.assignee_id && workloadMap.has(item.assignee_id)) {
          const workload = workloadMap.get(item.assignee_id)!;
          workload.itemCount++;
          if (item.due_date && item.due_date < today) {
            workload.overdueCount++;
          }
        }
      });

      (timeEntries || []).forEach((entry) => {
        if (workloadMap.has(entry.user_id)) {
          const workload = workloadMap.get(entry.user_id)!;
          workload.timeLoggedMinutes += entry.duration_minutes;
        }
      });

      // Sort by item count
      const sortedWorkloads = Array.from(workloadMap.values()).sort(
        (a, b) => b.itemCount - a.itemCount
      );

      setWorkloads(sortedWorkloads);
      setIsLoading(false);
    };

    fetchWorkloads();
  }, [supabase, workspaceId, boardId]);

  const maxItems = Math.max(...workloads.map((w) => w.itemCount), 1);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="animate-pulse flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-muted" />
            <div className="flex-1 h-4 bg-muted rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (workloads.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-4">
        No team members found
      </p>
    );
  }

  return (
    <ScrollArea className="h-[220px]">
      <div className="space-y-4">
        {workloads.map((workload) => (
          <div key={workload.id} className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Avatar className="h-6 w-6">
                  <AvatarImage src={workload.avatarUrl || undefined} />
                  <AvatarFallback className="text-[10px]">
                    {workload.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm font-medium truncate max-w-[120px]">
                  {workload.name}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{workload.itemCount} items</span>
                {workload.overdueCount > 0 && (
                  <span className="text-destructive">
                    ({workload.overdueCount} overdue)
                  </span>
                )}
              </div>
            </div>
            <Progress
              value={(workload.itemCount / maxItems) * 100}
              className={cn(
                "h-2",
                workload.overdueCount > 0 && "[&>div]:bg-destructive"
              )}
            />
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}




