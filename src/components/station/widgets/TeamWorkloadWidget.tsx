"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, Users } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getWorkspaceWorkload, type StationWorkloadRow } from "@/lib/actions/station";

interface TeamWorkloadWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

export function TeamWorkloadWidget({ workspaceId }: TeamWorkloadWidgetProps) {
  const [rows, setRows] = useState<StationWorkloadRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void getWorkspaceWorkload(workspaceId).then((data) => {
      if (!cancelled) {
        setRows(data);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  if (isLoading) {
    return (
      <div className="orbit-panel flex min-h-[200px] items-center justify-center p-6">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  const assigned = rows.filter((row) => row.itemCount > 0);
  const maxItems = Math.max(...rows.map((row) => row.itemCount), 1);

  return (
    <div className="orbit-panel p-4">
      <div className="mb-4 flex items-center gap-2">
        <Users className="h-4 w-4 text-rose-600 dark:text-rose-400" />
        <h3 className="text-sm font-semibold">Team workload</h3>
      </div>
      {assigned.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No assigned work yet. Counts come from board item assignees.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={row.id} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={row.avatarUrl || undefined} />
                    <AvatarFallback className="text-[10px]">{row.name.slice(0, 2)}</AvatarFallback>
                  </Avatar>
                  <span className="truncate">{row.name}</span>
                </div>
                <span className={cn("text-xs", row.overdueCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground")}>
                  {row.itemCount} items
                  {row.estimatedMinutes > 0 ? ` · ${row.estimatedMinutes}m` : ""}
                  {row.overdueCount > 0 ? ` · ${row.overdueCount} overdue` : ""}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min((row.itemCount / maxItems) * 100, 100)}%` }}
                  transition={{ delay: index * 0.05, duration: 0.4 }}
                  className={cn("h-full rounded-full", row.overdueCount > 0 ? "bg-rose-500" : "bg-cyan-500")}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
