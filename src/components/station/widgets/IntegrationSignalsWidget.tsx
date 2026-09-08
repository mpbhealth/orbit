"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle, Loader2, Plug, RefreshCw, XCircle } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getIntegrations, type OrbitIntegration } from "@/lib/actions/orbit-connect";

interface IntegrationSignalsWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

export function IntegrationSignalsWidget({ workspaceId }: IntegrationSignalsWidgetProps) {
  const [integrations, setIntegrations] = useState<OrbitIntegration[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void getIntegrations(workspaceId).then((data) => {
      if (!cancelled) {
        setIntegrations(data);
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

  return (
    <div className="orbit-panel p-4">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/10">
          <Plug className="h-4 w-4 text-violet-600 dark:text-violet-400" />
        </div>
        <div>
          <h4 className="text-sm font-medium">Integrations</h4>
          <p className="text-xs text-muted-foreground">Last sync status</p>
        </div>
      </div>

      {integrations.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No live integration signals. Connect an integration to see health here.
        </p>
      ) : (
        <div className="space-y-2">
          {integrations.map((integration, index) => {
            const status = !integration.is_enabled
              ? "disabled"
              : integration.last_sync_status ?? "pending";
            const Icon =
              status === "success" ? CheckCircle : status === "error" ? XCircle : status === "disabled" ? AlertTriangle : RefreshCw;
            const color =
              status === "success"
                ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                : status === "error"
                  ? "text-rose-600 dark:text-rose-400 bg-rose-500/10"
                  : "text-muted-foreground bg-slate-500/10";
            return (
              <motion.div
                key={integration.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3"
              >
                <div className="flex items-center gap-3">
                  <div className={cn("flex h-8 w-8 items-center justify-center rounded-lg", color)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm">{integration.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {integration.is_enabled ? "Enabled" : "Disabled"}
                    </p>
                  </div>
                </div>
                <span className={cn("rounded-full px-2 py-1 text-xs", color)}>
                  {status}
                </span>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
