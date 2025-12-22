"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Inbox,
  Ticket,
  Users,
  TrendingUp,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Loader2,
  X,
  RefreshCw,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getSignals, OrbitSignal } from "@/lib/actions/orbit-connect";
import Link from "next/link";

interface QueuesPanelProps {
  workspaceId: string;
  onClose: () => void;
}

interface QueueItem {
  id: string;
  type: "signal" | "task" | "mention";
  title: string;
  description?: string;
  value?: number;
  severity?: "info" | "warning" | "critical";
  href?: string;
  icon: typeof Inbox;
  color: string;
}

export function QueuesPanel({ workspaceId, onClose }: QueuesPanelProps) {
  const [signals, setSignals] = useState<OrbitSignal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const loadData = async () => {
    setIsLoading(true);
    const signalData = await getSignals(workspaceId);
    setSignals(signalData);
    setLastRefresh(new Date());
    setIsLoading(false);
  };

  // Transform signals into queue items
  const queueItems: QueueItem[] = signals
    .filter(s => (s.value ?? 0) > 0)
    .map(signal => ({
      id: signal.id,
      type: "signal" as const,
      title: signal.label || signal.signal_key.replace(/_/g, " "),
      description: `${signal.integration_key} integration`,
      value: signal.value ?? 0,
      severity: signal.severity || "info",
      href: signal.href || undefined,
      icon: getSignalIcon(signal.signal_key),
      color: getSeverityColor(signal.severity),
    }));

  // Separate by severity
  const criticalItems = queueItems.filter(i => i.severity === "critical");
  const warningItems = queueItems.filter(i => i.severity === "warning");
  const infoItems = queueItems.filter(i => i.severity === "info");

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="w-[400px] orbit-panel p-0 max-h-[500px] overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="p-4 border-b border-white/5 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
              <Inbox className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Queues</h3>
              <p className="text-xs text-slate-500">
                {queueItems.length} items • Updated {lastRefresh.toLocaleTimeString()}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={loadData}
              disabled={isLoading}
              className={cn(
                "p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors",
                isLoading && "animate-spin"
              )}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
          </div>
        ) : queueItems.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <p className="text-base font-medium text-white mb-1">All caught up!</p>
            <p className="text-sm text-slate-500">
              No active items in your queues
            </p>
          </div>
        ) : (
          <div className="p-3 space-y-4">
            {/* Critical Section */}
            {criticalItems.length > 0 && (
              <QueueSection
                title="Critical"
                items={criticalItems}
                accentColor="rose"
              />
            )}

            {/* Warning Section */}
            {warningItems.length > 0 && (
              <QueueSection
                title="Needs Attention"
                items={warningItems}
                accentColor="amber"
              />
            )}

            {/* Info Section */}
            {infoItems.length > 0 && (
              <QueueSection
                title="Active"
                items={infoItems}
                accentColor="cyan"
              />
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-white/5 shrink-0">
        <Link
          href={`/workspaces/${workspaceId}/station`}
          onClick={onClose}
          className={cn(
            "flex items-center justify-center gap-2 w-full py-2 rounded-lg",
            "text-slate-400 hover:text-white hover:bg-white/5",
            "transition-all text-sm"
          )}
        >
          Open Station
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </motion.div>
  );
}

function QueueSection({
  title,
  items,
  accentColor,
}: {
  title: string;
  items: QueueItem[];
  accentColor: "rose" | "amber" | "cyan";
}) {
  const colorMap = {
    rose: "text-rose-400",
    amber: "text-amber-400",
    cyan: "text-cyan-400",
  };

  return (
    <div>
      <p className={cn("text-xs font-medium uppercase tracking-wider mb-2", colorMap[accentColor])}>
        {title} ({items.length})
      </p>
      <div className="space-y-2">
        {items.map((item, index) => (
          <QueueItemCard key={item.id} item={item} index={index} />
        ))}
      </div>
    </div>
  );
}

function QueueItemCard({ item, index }: { item: QueueItem; index: number }) {
  const Icon = item.icon;

  const severityStyles = {
    critical: "border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/10",
    warning: "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10",
    info: "border-cyan-500/30 bg-cyan-500/5 hover:bg-cyan-500/10",
  };

  const content = (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className={cn(
        "flex items-center gap-3 p-3 rounded-xl border",
        "transition-all group cursor-pointer",
        severityStyles[item.severity || "info"]
      )}
    >
      <div className={cn(
        "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
        item.color
      )}>
        <Icon className="w-5 h-5" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-white truncate capitalize">
            {item.title}
          </p>
          {item.value !== undefined && (
            <span className={cn(
              "px-2 py-0.5 rounded-full text-xs font-bold",
              item.severity === "critical" && "bg-rose-500/20 text-rose-400",
              item.severity === "warning" && "bg-amber-500/20 text-amber-400",
              item.severity === "info" && "bg-cyan-500/20 text-cyan-400"
            )}>
              {item.value}
            </span>
          )}
        </div>
        {item.description && (
          <p className="text-xs text-slate-500 truncate">{item.description}</p>
        )}
      </div>

      {item.href && (
        <ExternalLink className="w-4 h-4 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
      )}
    </motion.div>
  );

  if (item.href) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    );
  }

  return content;
}

function getSignalIcon(signalKey: string): typeof Inbox {
  if (signalKey.includes("ticket")) return Ticket;
  if (signalKey.includes("lead")) return TrendingUp;
  if (signalKey.includes("user") || signalKey.includes("member") || signalKey.includes("concierge")) return Users;
  if (signalKey.includes("sla") || signalKey.includes("overdue")) return Clock;
  if (signalKey.includes("incident") || signalKey.includes("alert")) return AlertTriangle;
  return Zap;
}

function getSeverityColor(severity: string | null): string {
  switch (severity) {
    case "critical":
      return "bg-rose-500/10 text-rose-400";
    case "warning":
      return "bg-amber-500/10 text-amber-400";
    default:
      return "bg-cyan-500/10 text-cyan-400";
  }
}

