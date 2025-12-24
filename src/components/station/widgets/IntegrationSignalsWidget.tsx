"use client";

import { motion } from "framer-motion";
import { Plug, CheckCircle, AlertTriangle, XCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils/cn";

interface IntegrationSignalsWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

/**
 * Integration Signals Widget - Placeholder for MPB system health monitoring
 * Will be connected to real integration status when connectors are implemented
 */
export function IntegrationSignalsWidget({ }: IntegrationSignalsWidgetProps) {
  // Placeholder integration status
  const integrations = [
    { id: "orbit", name: "Orbit Core", status: "connected" as const },
    { id: "supabase", name: "Supabase", status: "connected" as const },
    { id: "mpb_systems", name: "MPB Systems", status: "pending" as const },
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "connected":
        return CheckCircle;
      case "warning":
        return AlertTriangle;
      case "error":
        return XCircle;
      default:
        return RefreshCw;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "connected":
        return "text-emerald-400 bg-emerald-500/10";
      case "warning":
        return "text-amber-400 bg-amber-500/10";
      case "error":
        return "text-rose-400 bg-rose-500/10";
      default:
        return "text-slate-400 bg-slate-500/10";
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "connected":
        return "Connected";
      case "warning":
        return "Warning";
      case "error":
        return "Error";
      default:
        return "Pending";
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
          <Plug className="w-4 h-4 text-violet-400" />
        </div>
        <div>
          <h4 className="text-sm font-medium text-white">System Status</h4>
          <p className="text-xs text-slate-500">Integration health</p>
        </div>
      </div>

      {/* Integration List */}
      <div className="space-y-2 flex-1">
        {integrations.map((integration, index) => {
          const Icon = getStatusIcon(integration.status);
          const colorClass = getStatusColor(integration.status);

          return (
            <motion.div
              key={integration.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              className={cn(
                "flex items-center justify-between p-3 rounded-xl",
                "bg-white/[0.02] border border-white/5"
              )}
            >
              <div className="flex items-center gap-3">
                <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", colorClass)}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-sm text-slate-200">{integration.name}</span>
              </div>
              <span className={cn("text-xs px-2 py-1 rounded-full", colorClass)}>
                {getStatusLabel(integration.status)}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Footer note */}
      <p className="text-xs text-slate-500 text-center mt-4">
        MPB system connectors coming soon
      </p>
    </div>
  );
}




