"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { getOverdueCountAction } from "@/lib/actions/dashboards";

interface OverdueCardProps {
  workspaceId: string;
  boardId?: string;
}

export function OverdueCard({ workspaceId, boardId }: OverdueCardProps) {
  const [count, setCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const result = await getOverdueCountAction(workspaceId, boardId);
      setCount(result);
      setIsLoading(false);
    };

    fetchData();
  }, [workspaceId, boardId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-24">
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-1">
          {count > 0 && <AlertTriangle className="h-6 w-6 text-destructive" />}
          <span className={`text-4xl font-bold ${count > 0 ? "text-destructive" : "text-green-500"}`}>
            {count}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {count === 0 ? "No overdue items" : count === 1 ? "item overdue" : "items overdue"}
        </p>
      </div>
    </div>
  );
}

