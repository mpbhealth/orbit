"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Bar, BarChart, Tooltip, XAxis, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";
import { chartTick, chartTooltipStyle } from "@/components/charts/theme";
import { getAgingAction } from "@/lib/actions/dashboards";

export function AgingChart({
  workspaceId,
  boardId,
}: {
  workspaceId: string;
  boardId?: string;
}) {
  const [data, setData] = useState<Array<{ bucket: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void getAgingAction(workspaceId, boardId).then((rows) => {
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
        <XAxis dataKey="bucket" tick={{ ...chartTick, fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ ...chartTick, fontSize: 11 }} />
        <Tooltip contentStyle={chartTooltipStyle} />
        <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
      </BarChart>
    </SizedChart>
  );
}
