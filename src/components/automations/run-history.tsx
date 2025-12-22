"use client";

import { useState, useEffect } from "react";
import { CheckCircle, XCircle, Clock, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getAutomationRunsAction } from "@/lib/actions/automations";
import { formatDate } from "@/lib/utils/dates";
import type { AutomationRun } from "@/types/database.types";

interface RunHistoryProps {
  ruleId: string;
}

export function RunHistory({ ruleId }: RunHistoryProps) {
  const [runs, setRuns] = useState<AutomationRun[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchRuns = async () => {
      setIsLoading(true);
      const data = await getAutomationRunsAction(ruleId);
      setRuns(data);
      setIsLoading(false);
    };

    fetchRuns();
  }, [ruleId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (runs.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        No runs yet. This automation has not been triggered.
      </div>
    );
  }

  return (
    <ScrollArea className="h-64">
      <div className="space-y-2">
        {runs.map((run) => (
          <div
            key={run.id}
            className="flex items-center justify-between p-3 border rounded-lg"
          >
            <div className="flex items-center gap-3">
              {run.status === "success" && (
                <CheckCircle className="h-5 w-5 text-green-500" />
              )}
              {run.status === "failed" && (
                <XCircle className="h-5 w-5 text-destructive" />
              )}
              {run.status === "running" && (
                <Loader2 className="h-5 w-5 animate-spin text-primary" />
              )}
              {run.status === "pending" && (
                <Clock className="h-5 w-5 text-muted-foreground" />
              )}
              <div>
                <p className="text-sm font-medium">
                  {run.item_id ? `Item: ${run.item_id.slice(0, 8)}...` : "Batch run"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(run.created_at)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={
                  run.status === "success"
                    ? "default"
                    : run.status === "failed"
                    ? "destructive"
                    : "secondary"
                }
              >
                {run.status}
              </Badge>
              {run.error && (
                <span className="text-xs text-destructive max-w-32 truncate">
                  {(run.error as { message?: string })?.message || "Error"}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

