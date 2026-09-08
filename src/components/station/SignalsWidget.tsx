"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { 
  Activity, 
  AlertTriangle, 
  AlertCircle,
  TrendingUp,
  Users,
  Ticket,
  ChevronRight,
  RefreshCw,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getSignals, OrbitSignal } from "@/lib/actions/orbit-connect";

interface SignalsWidgetProps {
  workspaceId: string;
  className?: string;
}

export function SignalsWidget({ workspaceId, className }: SignalsWidgetProps) {
  const [signals, setSignals] = useState<OrbitSignal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  useEffect(() => {
    loadSignals();
    
    // Auto-refresh every 60 seconds
    const interval = setInterval(() => {
      loadSignals();
    }, 60000);

    return () => clearInterval(interval);
  }, [workspaceId]);

  const loadSignals = async () => {
    const data = await getSignals(workspaceId);
    setSignals(data);
    setLastRefresh(new Date());
    setIsLoading(false);
  };

  const handleRefresh = () => {
    setIsLoading(true);
    loadSignals();
  };

  const getSignalIcon = (signalKey: string) => {
    if (signalKey.includes("ticket")) return Ticket;
    if (signalKey.includes("lead")) return TrendingUp;
    if (signalKey.includes("incident")) return AlertTriangle;
    if (signalKey.includes("user") || signalKey.includes("member")) return Users;
    return Activity;
  };

  const getSeverityStyles = (severity: string | null) => {
    switch (severity) {
      case "critical":
        return {
          bg: "bg-rose-500/10",
          border: "border-rose-500/30",
          text: "text-rose-600 dark:text-rose-400",
          icon: "text-rose-500",
          glow: "shadow-rose-500/20",
        };
      case "warning":
        return {
          bg: "bg-amber-500/10",
          border: "border-amber-500/30",
          text: "text-amber-600 dark:text-amber-400",
          icon: "text-amber-500",
          glow: "shadow-amber-500/20",
        };
      default:
        return {
          bg: "bg-cyan-500/10",
          border: "border-cyan-500/30",
          text: "text-cyan-700 dark:text-cyan-400",
          icon: "text-cyan-500",
          glow: "shadow-cyan-500/20",
        };
    }
  };

  if (isLoading && signals.length === 0) {
    return (
      <div className={cn("rounded-2xl border border-border bg-muted/40 p-6", className)}>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
            <Zap className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Live Signals</h3>
            <p className="text-xs text-muted-foreground">Loading...</p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (signals.length === 0) {
    return (
      <div className={cn("rounded-2xl border border-border bg-muted/40 p-6", className)}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <Zap className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Live Signals</h3>
              <p className="text-xs text-muted-foreground">Real-time system metrics</p>
            </div>
          </div>
        </div>
        <div className="text-center py-6">
          <Zap className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No signals yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Enable integrations to see live data
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("rounded-2xl border border-border bg-muted/40 p-6", className)}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
            <Zap className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Live Signals</h3>
            <p className="text-xs text-muted-foreground" suppressHydrationWarning>
              Updated {lastRefresh.toLocaleTimeString()}
            </p>
          </div>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isLoading}
          className={cn(
            "p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors",
            isLoading && "animate-spin"
          )}
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Signals Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {signals.map((signal, index) => {
          const Icon = getSignalIcon(signal.signal_key);
          const styles = getSeverityStyles(signal.severity);

          return (
            <motion.a
              key={signal.id}
              href={signal.href || "#"}
              target={signal.href ? "_blank" : undefined}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className={cn(
                "p-4 rounded-xl border",
                styles.bg,
                styles.border,
                "hover:shadow-lg transition-all",
                styles.glow,
                signal.href && "cursor-pointer"
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className={cn("w-4 h-4", styles.icon)} />
                {signal.severity === "critical" && (
                  <AlertCircle className="w-3 h-3 text-rose-500 animate-pulse" />
                )}
              </div>
              <p className={cn("text-2xl font-bold", styles.text)}>
                {signal.value ?? 0}
              </p>
              <p className="text-xs text-muted-foreground mt-1 truncate">
                {signal.label || signal.signal_key.replace(/_/g, " ")}
              </p>
            </motion.a>
          );
        })}
      </div>
    </div>
  );
}

// Compact version for dock/panels
export function SignalsStrip({ workspaceId }: { workspaceId: string }) {
  const [signals, setSignals] = useState<OrbitSignal[]>([]);

  useEffect(() => {
    loadSignals();
    const interval = setInterval(loadSignals, 60000);
    return () => clearInterval(interval);
  }, [workspaceId]);

  const loadSignals = async () => {
    const data = await getSignals(workspaceId);
    setSignals(data);
  };

  const criticalSignals = signals.filter(s => s.severity === "critical" && (s.value ?? 0) > 0);
  const warningSignals = signals.filter(s => s.severity === "warning" && (s.value ?? 0) > 0);

  if (criticalSignals.length === 0 && warningSignals.length === 0) {
    return null;
  }

  return (
    <div className="flex items-center gap-2">
      {criticalSignals.map(signal => (
        <span
          key={signal.id}
          className="px-2 py-1 rounded-full text-xs font-medium bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30"
        >
          {signal.label}: {signal.value}
        </span>
      ))}
      {warningSignals.map(signal => (
        <span
          key={signal.id}
          className="px-2 py-1 rounded-full text-xs font-medium bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30"
        >
          {signal.label}: {signal.value}
        </span>
      ))}
    </div>
  );
}

