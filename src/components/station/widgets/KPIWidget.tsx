"use client";

import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Minus, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface KPIWidgetProps {
  workspaceId: string;
  config?: {
    metrics?: string[];
  };
}

/**
 * KPI Widget - Placeholder for key performance indicators
 * Will be connected to real analytics when MPB systems are integrated
 */
export function KPIWidget({ config }: KPIWidgetProps) {
  // Placeholder KPIs - will be replaced with real data
  const kpis = [
    {
      id: "tasks_completed",
      label: "Tasks Completed",
      value: "—",
      change: null,
      unit: "",
    },
    {
      id: "avg_response",
      label: "Avg Response",
      value: "—",
      change: null,
      unit: "",
    },
    {
      id: "satisfaction",
      label: "Satisfaction",
      value: "—",
      change: null,
      unit: "",
    },
  ];

  // Filter by config if provided
  const displayKpis = config?.metrics
    ? kpis.filter((k) => config.metrics?.includes(k.id))
    : kpis;

  return (
    <div className="h-full flex flex-col">
      {displayKpis.length > 0 ? (
        <div className="space-y-3">
          {displayKpis.map((kpi, index) => (
            <KPICard key={kpi.id} kpi={kpi} index={index} />
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/10 to-purple-500/10 flex items-center justify-center mb-4">
            <BarChart3 className="w-8 h-8 text-violet-600 dark:text-violet-400" />
          </div>
          <p className="text-foreground font-medium mb-1">KPI Dashboard</p>
          <p className="text-sm text-muted-foreground max-w-[200px]">
            Connect your analytics to track key performance metrics
          </p>
        </div>
      )}
    </div>
  );
}

interface KPICardProps {
  kpi: {
    id: string;
    label: string;
    value: string | number;
    change: number | null;
    unit: string;
  };
  index: number;
}

function KPICard({ kpi, index }: KPICardProps) {
  const TrendIcon =
    kpi.change === null
      ? Minus
      : kpi.change > 0
      ? TrendingUp
      : kpi.change < 0
      ? TrendingDown
      : Minus;

  const trendColor =
    kpi.change === null
      ? "text-muted-foreground"
      : kpi.change > 0
      ? "text-emerald-600 dark:text-emerald-400"
      : kpi.change < 0
      ? "text-rose-600 dark:text-rose-400"
      : "text-muted-foreground";

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className={cn(
        "p-4 rounded-xl",
        "bg-muted/40 border border-border"
      )}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-muted-foreground">{kpi.label}</span>
        <div className={cn("flex items-center gap-1", trendColor)}>
          <TrendIcon className="w-4 h-4" />
          {kpi.change !== null && (
            <span className="text-xs font-medium">
              {kpi.change > 0 ? "+" : ""}
              {kpi.change}%
            </span>
          )}
        </div>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl font-bold text-foreground">{kpi.value}</span>
        {kpi.unit && <span className="text-sm text-muted-foreground">{kpi.unit}</span>}
      </div>
    </motion.div>
  );
}




