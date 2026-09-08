"use client";

import { useState, useEffect } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";
import { Loader2 } from "lucide-react";
import { getItemsByAssigneeAction } from "@/lib/actions/dashboards";

interface AssigneeChartProps {
  workspaceId: string;
  boardId?: string;
}

export function AssigneeChart({ workspaceId, boardId }: AssigneeChartProps) {
  const [data, setData] = useState<Array<{ assignee: string; count: number }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const result = await getItemsByAssigneeAction(workspaceId, boardId);
      setData(result.map((item) => ({ assignee: item.assignee, count: item.count })));
      setIsLoading(false);
    };

    fetchData();
  }, [workspaceId, boardId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground">
        No items to display
      </div>
    );
  }

  return (
    <SizedChart height={200}>
      <BarChart data={data} layout="vertical" margin={{ left: 80 }}>
        <XAxis type="number" allowDecimals={false} />
        <YAxis 
          type="category" 
          dataKey="assignee" 
          width={75}
          tick={{ fontSize: 12 }}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: "hsl(var(--background))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "8px",
          }}
        />
        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
      </BarChart>
    </SizedChart>
  );
}

