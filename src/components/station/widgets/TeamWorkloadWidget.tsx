"use client";

import { motion } from "framer-motion";
import { Users, BarChart2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface TeamWorkloadWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

/**
 * Team Workload Widget - Placeholder for team capacity visualization
 * Will be connected to real team data when available
 */
export function TeamWorkloadWidget({ }: TeamWorkloadWidgetProps) {
  // Placeholder team data
  const teamMembers = [
    { id: "1", name: "Team Member", tasks: 0, capacity: 10 },
  ];

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500/10 to-pink-500/10 flex items-center justify-center mb-4">
          <Users className="w-8 h-8 text-rose-400" />
        </div>
        <p className="text-slate-300 font-medium mb-1">Team Workload</p>
        <p className="text-sm text-slate-500 max-w-[200px]">
          Visualize team capacity and task distribution across your workspace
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

interface WorkloadBarProps {
  name: string;
  tasks: number;
  capacity: number;
  index: number;
}

function WorkloadBar({ name, tasks, capacity, index }: WorkloadBarProps) {
  const percentage = Math.min((tasks / capacity) * 100, 100);
  const isOverloaded = tasks > capacity;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className="space-y-1"
    >
      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-300">{name}</span>
        <span className={cn(isOverloaded ? "text-rose-400" : "text-slate-500")}>
          {tasks}/{capacity}
        </span>
      </div>
      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ delay: index * 0.1 + 0.2, duration: 0.5 }}
          className={cn(
            "h-full rounded-full",
            isOverloaded
              ? "bg-rose-500"
              : percentage > 80
              ? "bg-amber-500"
              : "bg-cyan-500"
          )}
        />
      </div>
    </motion.div>
  );
}




