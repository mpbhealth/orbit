"use client";

import { motion } from "framer-motion";
import { Users, Clock, AlertCircle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface QueueWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

/**
 * Queue Widget - Placeholder for patient/customer queue management
 * Will be connected to real queue data when MPB systems are integrated
 */
export function QueueWidget({ }: QueueWidgetProps) {
  // Placeholder data - will be replaced with real queue data
  const queueStats = {
    waiting: 0,
    inProgress: 0,
    completed: 0,
    avgWaitTime: "—",
  };

  return (
    <div className="h-full flex flex-col">
      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <StatBadge
          icon={Users}
          label="Waiting"
          value={queueStats.waiting}
          color="amber"
        />
        <StatBadge
          icon={Clock}
          label="Active"
          value={queueStats.inProgress}
          color="cyan"
        />
        <StatBadge
          icon={CheckCircle}
          label="Done"
          value={queueStats.completed}
          color="emerald"
        />
        <StatBadge
          icon={AlertCircle}
          label="Avg Wait"
          value={queueStats.avgWaitTime}
          color="violet"
          isText
        />
      </div>

      {/* Queue List Placeholder */}
      <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 flex items-center justify-center mb-4">
          <Users className="w-8 h-8 text-amber-400" />
        </div>
        <p className="text-slate-300 font-medium mb-1">Queue Widget</p>
        <p className="text-sm text-slate-500 max-w-[200px]">
          Connect your queue management system to see real-time patient/customer status
        </p>
        <button
          disabled
          className={cn(
            "mt-4 flex items-center gap-2 px-4 py-2 rounded-xl",
            "bg-white/5 text-slate-500 border border-white/10",
            "cursor-not-allowed opacity-50 text-sm"
          )}
        >
          Coming Soon
        </button>
      </div>
    </div>
  );
}

interface StatBadgeProps {
  icon: React.ElementType;
  label: string;
  value: number | string;
  color: "amber" | "cyan" | "emerald" | "violet";
  isText?: boolean;
}

function StatBadge({ icon: Icon, label, value, color, isText }: StatBadgeProps) {
  const colors = {
    amber: "bg-amber-500/10 text-amber-400",
    cyan: "bg-cyan-500/10 text-cyan-400",
    emerald: "bg-emerald-500/10 text-emerald-400",
    violet: "bg-violet-500/10 text-violet-400",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex flex-col items-center p-2 rounded-xl",
        colors[color],
        "border border-white/5"
      )}
    >
      <Icon className="w-4 h-4 mb-1" />
      <span className={cn("font-bold", isText ? "text-sm" : "text-lg")}>
        {value}
      </span>
      <span className="text-[10px] text-slate-500 uppercase tracking-wider">
        {label}
      </span>
    </motion.div>
  );
}




