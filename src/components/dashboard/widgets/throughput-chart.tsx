"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Bar, BarChart, Tooltip, XAxis, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";
import { chartTick, chartTooltipStyle } from "@/components/charts/theme";
import { getThroughputAction } from "@/lib/actions/dashboards";

export function ThroughputChart({
  workspaceId,
  boardId,
}: {
  workspaceId: string;
  boardId?: string;
}) {
  const [data, setData] = useState<Array<{ week: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getThroughputAction(workspaceId, boardId).then((rows) => {
      setData(rows);
      setLoading(false);
    });
  }, [workspaceId, boardId]);

  if (loading) {
    return (
      <div className="flex h-24 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <SizedChart height={180}>
      <BarChart data={data}>
        <XAxis dataKey="week" tick={{ ...chartTick, fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ ...chartTick, fontSize: 11 }} />
        <Tooltip contentStyle={chartTooltipStyle} />
        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
      </BarChart>
    </SizedChart>
  );
}
