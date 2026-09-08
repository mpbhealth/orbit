"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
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
  Hand,
  UserPlus,
  UserMinus,
  Timer,
  Filter,
  LayoutGrid,
  List,
  GripVertical,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getSignals, OrbitSignal } from "@/lib/actions/orbit-connect";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";

// ============================================================================
// TYPES
// ============================================================================

interface QueuesPanelProps {
  workspaceId: string;
  onClose: () => void;
}

interface QueueItem {
  id: string;
  type: "signal" | "task" | "ticket" | "lead" | "approval";
  title: string;
  description?: string;
  value?: number;
  severity?: "info" | "warning" | "critical";
  slaMinutesRemaining?: number;
  slaDeadline?: Date;
  href?: string;
  icon: typeof Inbox;
  color: string;
  claimedBy?: string;
  claimedByName?: string;
  isClaimed?: boolean;
  source: string;
  createdAt: Date;
}

type ViewMode = "list" | "swimlane";
type SwimlaneGroup = "severity" | "type" | "source";

// ============================================================================
// COMPONENT
// ============================================================================

export function QueuesPanel({ workspaceId, onClose }: QueuesPanelProps) {
  const [signals, setSignals] = useState<OrbitSignal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [swimlaneGroup, setSwimlaneGroup] = useState<SwimlaneGroup>("severity");
  const [claimedItems, setClaimedItems] = useState<Set<string>>(new Set());
  const [currentUserId] = useState<string>("current-user"); // Would come from auth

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

  // Transform signals into queue items with enhanced data
  const queueItems: QueueItem[] = useMemo(() => {
    return signals
      .filter(s => (s.value ?? 0) > 0)
      .map(signal => {
        const dueDate =
          typeof signal.payload?.due_date === "string" ? signal.payload.due_date : null;
        const slaMinutes = dueDate
          ? Math.round((new Date(dueDate).getTime() - Date.now()) / 60000)
          : undefined;

        return {
          id: signal.id,
          type: getSignalType(signal.signal_key),
          title: signal.label || signal.signal_key.replace(/_/g, " "),
          description: `${signal.integration_key} integration`,
          value: signal.value ?? 0,
          severity: signal.severity || "info",
          slaMinutesRemaining: slaMinutes,
          slaDeadline: dueDate ? new Date(dueDate) : undefined,
          href: signal.href || undefined,
          icon: getSignalIcon(signal.signal_key),
          color: getSeverityColor(signal.severity),
          isClaimed: claimedItems.has(signal.id),
          source: signal.integration_key,
          createdAt: new Date(),
        };
      });
  }, [signals, claimedItems]);

  // Group items for swimlane view
  const groupedItems = useMemo(() => {
    const groups: Record<string, QueueItem[]> = {};
    
    queueItems.forEach(item => {
      let key: string;
      switch (swimlaneGroup) {
        case "severity":
          key = item.severity || "info";
          break;
        case "type":
          key = item.type;
          break;
        case "source":
          key = item.source;
          break;
        default:
          key = "all";
      }
      
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    });

    // Sort lanes by priority
    if (swimlaneGroup === "severity") {
      const order = ["critical", "warning", "info"];
      return Object.fromEntries(
        order.filter(k => groups[k]).map(k => [k, groups[k]])
      );
    }

    return groups;
  }, [queueItems, swimlaneGroup]);

  // Claim/release handlers
  const handleClaim = useCallback((itemId: string) => {
    setClaimedItems(prev => new Set([...prev, itemId]));
    // In real impl: API call to claim item
  }, []);

  const handleRelease = useCallback((itemId: string) => {
    setClaimedItems(prev => {
      const next = new Set(prev);
      next.delete(itemId);
      return next;
    });
    // In real impl: API call to release item
  }, []);

  // Stats
  const stats = useMemo(() => ({
    total: queueItems.length,
    critical: queueItems.filter(i => i.severity === "critical").length,
    warning: queueItems.filter(i => i.severity === "warning").length,
    slaRisk: queueItems.filter(i => i.slaMinutesRemaining && i.slaMinutesRemaining < 30).length,
    claimed: claimedItems.size,
  }), [queueItems, claimedItems]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className="w-[520px] orbit-panel-elevated p-0 max-h-[600px] overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="p-4 border-b border-border/50 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500/20 to-rose-500/20 flex items-center justify-center">
              <Inbox className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Operations Cockpit</h3>
              <p className="text-xs text-muted-foreground">
                {stats.total} items 
                {stats.slaRisk > 0 && <span className="text-rose-600 dark:text-rose-400 ml-1">• {stats.slaRisk} SLA risk</span>}
                {stats.claimed > 0 && <span className="text-cyan-700 dark:text-cyan-400 ml-1">• {stats.claimed} claimed</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {/* View Mode Toggle */}
            <div className="flex items-center border border-border rounded-lg p-0.5 mr-2">
              <button
                onClick={() => setViewMode("list")}
                className={cn(
                  "p-1.5 rounded transition-colors",
                  viewMode === "list" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode("swimlane")}
                className={cn(
                  "p-1.5 rounded transition-colors",
                  viewMode === "swimlane" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            <button
              onClick={loadData}
              disabled={isLoading}
              className={cn(
                "p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors",
                isLoading && "animate-spin"
              )}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Swimlane Group Selector (only in swimlane mode) */}
        {viewMode === "swimlane" && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Group by:</span>
            <div className="flex gap-1">
              {(["severity", "type", "source"] as SwimlaneGroup[]).map(group => (
                <button
                  key={group}
                  onClick={() => setSwimlaneGroup(group)}
                  className={cn(
                    "px-2 py-1 rounded text-xs font-medium transition-colors",
                    swimlaneGroup === group
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  {group.charAt(0).toUpperCase() + group.slice(1)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-amber-600 dark:text-amber-400 animate-spin" />
          </div>
        ) : queueItems.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="text-base font-medium text-foreground mb-1">All caught up!</p>
            <p className="text-sm text-muted-foreground">
              No active items in your queues
            </p>
          </div>
        ) : viewMode === "list" ? (
          // List View
          <div className="p-3 space-y-2">
            {queueItems.map((item, index) => (
              <QueueItemCard
                key={item.id}
                item={item}
                index={index}
                onClaim={() => handleClaim(item.id)}
                onRelease={() => handleRelease(item.id)}
              />
            ))}
          </div>
        ) : (
          // Swimlane View
          <div className="p-3 flex gap-3 overflow-x-auto min-h-[400px]">
            {Object.entries(groupedItems).map(([lane, items]) => (
              <SwimlaneColumn
                key={lane}
                title={formatLaneTitle(lane, swimlaneGroup)}
                items={items}
                accentColor={getLaneColor(lane, swimlaneGroup)}
                onClaim={handleClaim}
                onRelease={handleRelease}
              />
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="p-3 border-t border-border/50 shrink-0 bg-muted/30">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            Updated {lastRefresh.toLocaleTimeString()}
          </span>
          <Link
            href={`/workspaces/${workspaceId}/station`}
            onClick={onClose}
            className="text-xs text-primary hover:underline"
          >
            Open Station →
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================================
// QUEUE ITEM CARD
// ============================================================================

function QueueItemCard({ 
  item, 
  index,
  onClaim,
  onRelease,
}: { 
  item: QueueItem; 
  index: number;
  onClaim: () => void;
  onRelease: () => void;
}) {
  const Icon = item.icon;

  const severityStyles = {
    critical: "border-l-rose-500 bg-rose-500/5",
    warning: "border-l-amber-500 bg-amber-500/5",
    info: "border-l-cyan-500 bg-cyan-500/5",
  };

  const content = (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className={cn(
        "flex items-center gap-3 p-3 rounded-xl border-l-2 border border-border/50",
        "transition-all group hover:border-border",
        severityStyles[item.severity || "info"],
        item.isClaimed && "ring-1 ring-cyan-500/30"
      )}
    >
      {/* Icon */}
      <div className={cn(
        "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
        item.color
      )}>
        <Icon className="w-5 h-5" />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-foreground truncate capitalize">
            {item.title}
          </p>
          {item.value !== undefined && (
            <span className={cn(
              "px-2 py-0.5 rounded-full text-xs font-bold",
              item.severity === "critical" && "bg-rose-500/20 text-rose-600 dark:text-rose-400",
              item.severity === "warning" && "bg-amber-500/20 text-amber-600 dark:text-amber-400",
              item.severity === "info" && "bg-cyan-500/20 text-cyan-700 dark:text-cyan-400"
            )}>
              {item.value}
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-2 mt-0.5">
          {item.description && (
            <p className="text-xs text-muted-foreground truncate">{item.description}</p>
          )}
          
          {/* SLA Timer */}
          {item.slaMinutesRemaining !== undefined && (
            <SLATimer 
              minutesRemaining={item.slaMinutesRemaining} 
              severity={item.severity || "info"}
            />
          )}

          {/* Claimed indicator */}
          {item.isClaimed && (
            <span className="flex items-center gap-1 text-xs text-cyan-700 dark:text-cyan-400">
              <Hand className="w-3 h-3" />
              Claimed
            </span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1 shrink-0">
        {item.isClaimed ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onRelease();
            }}
            className="h-7 text-xs text-muted-foreground hover:text-foreground"
          >
            <UserMinus className="w-3 h-3 mr-1" />
            Release
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClaim();
            }}
            className="h-7 text-xs text-cyan-700 dark:text-cyan-400 hover:text-cyan-800 dark:hover:text-cyan-300"
          >
            <UserPlus className="w-3 h-3 mr-1" />
            Claim
          </Button>
        )}

        {item.href && (
          <a
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
          >
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <ExternalLink className="w-4 h-4" />
            </Button>
          </a>
        )}
      </div>
    </motion.div>
  );

  return content;
}

// ============================================================================
// SWIMLANE COLUMN
// ============================================================================

function SwimlaneColumn({
  title,
  items,
  accentColor,
  onClaim,
  onRelease,
}: {
  title: string;
  items: QueueItem[];
  accentColor: string;
  onClaim: (id: string) => void;
  onRelease: (id: string) => void;
}) {
  return (
    <div className="w-[220px] flex-shrink-0 flex flex-col">
      {/* Column Header */}
      <div className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-t-lg border-t-2",
        `border-t-${accentColor}`,
        "bg-muted/50"
      )}>
        <span className="text-sm font-medium text-foreground capitalize">{title}</span>
        <span className={cn(
          "px-1.5 py-0.5 rounded text-xs font-bold",
          `bg-${accentColor}/20 text-${accentColor}`
        )}>
          {items.length}
        </span>
      </div>

      {/* Column Content */}
      <div className="flex-1 space-y-2 p-2 bg-muted/30 rounded-b-lg min-h-[300px]">
        {items.map((item, index) => (
          <SwimlaneCard
            key={item.id}
            item={item}
            index={index}
            onClaim={() => onClaim(item.id)}
            onRelease={() => onRelease(item.id)}
          />
        ))}
        {items.length === 0 && (
          <div className="text-center py-8 text-muted-foreground text-xs">
            No items
          </div>
        )}
      </div>
    </div>
  );
}

function SwimlaneCard({
  item,
  index,
  onClaim,
  onRelease,
}: {
  item: QueueItem;
  index: number;
  onClaim: () => void;
  onRelease: () => void;
}) {
  const Icon = item.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.02 }}
      className={cn(
        "p-3 rounded-lg border bg-background",
        "hover:border-border transition-colors cursor-pointer",
        item.isClaimed && "ring-1 ring-cyan-500/30"
      )}
    >
      <div className="flex items-start gap-2">
        <div className={cn("w-6 h-6 rounded flex items-center justify-center shrink-0", item.color)}>
          <Icon className="w-3 h-3" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-foreground truncate capitalize">
            {item.title}
          </p>
          {item.value !== undefined && (
            <span className="text-[10px] text-muted-foreground">
              {item.value} items
            </span>
          )}
        </div>
      </div>

      {/* SLA and actions */}
      <div className="flex items-center justify-between mt-2">
        {item.slaMinutesRemaining !== undefined && (
          <SLATimer minutesRemaining={item.slaMinutesRemaining} severity={item.severity || "info"} compact />
        )}
        <button
          onClick={item.isClaimed ? onRelease : onClaim}
          className={cn(
            "text-[10px] font-medium px-1.5 py-0.5 rounded",
            item.isClaimed 
              ? "text-muted-foreground hover:text-foreground" 
              : "text-cyan-700 dark:text-cyan-400 hover:text-cyan-800 dark:hover:text-cyan-300 bg-cyan-500/10"
          )}
        >
          {item.isClaimed ? "Release" : "Claim"}
        </button>
      </div>
    </motion.div>
  );
}

// ============================================================================
// SLA TIMER
// ============================================================================

function SLATimer({ 
  minutesRemaining, 
  severity,
  compact = false,
}: { 
  minutesRemaining: number;
  severity: "info" | "warning" | "critical";
  compact?: boolean;
}) {
  const isUrgent = minutesRemaining < 30;
  const isCritical = minutesRemaining < 15;

  const formatTime = (mins: number) => {
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    const minutes = mins % 60;
    return `${hours}h ${minutes}m`;
  };

  if (compact) {
    return (
      <span className={cn(
        "flex items-center gap-1 text-[10px] font-mono",
        isCritical ? "text-rose-600 dark:text-rose-400" : isUrgent ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground"
      )}>
        <Timer className="w-2.5 h-2.5" />
        {formatTime(minutesRemaining)}
      </span>
    );
  }

  return (
    <motion.span
      animate={isCritical ? { scale: [1, 1.05, 1] } : {}}
      transition={{ duration: 1, repeat: Infinity }}
      className={cn(
        "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold",
        isCritical && "bg-rose-500/20 text-rose-600 dark:text-rose-400",
        isUrgent && !isCritical && "bg-amber-500/20 text-amber-600 dark:text-amber-400",
        !isUrgent && "bg-muted text-muted-foreground"
      )}
    >
      <Timer className="w-3 h-3" />
      {formatTime(minutesRemaining)}
    </motion.span>
  );
}

// ============================================================================
// HELPERS
// ============================================================================

function getSignalType(signalKey: string): QueueItem["type"] {
  if (signalKey.includes("ticket")) return "ticket";
  if (signalKey.includes("lead")) return "lead";
  if (signalKey.includes("approval")) return "approval";
  return "signal";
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
      return "bg-rose-500/10 text-rose-600 dark:text-rose-400";
    case "warning":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
    default:
      return "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400";
  }
}

function formatLaneTitle(lane: string, groupBy: SwimlaneGroup): string {
  if (groupBy === "severity") {
    const titles: Record<string, string> = {
      critical: "🔴 Critical",
      warning: "🟡 Needs Attention",
      info: "🟢 Active",
    };
    return titles[lane] || lane;
  }
  return lane.charAt(0).toUpperCase() + lane.slice(1).replace(/_/g, " ");
}

function getLaneColor(lane: string, groupBy: SwimlaneGroup): string {
  if (groupBy === "severity") {
    const colors: Record<string, string> = {
      critical: "rose-500",
      warning: "amber-500",
      info: "cyan-500",
    };
    return colors[lane] || "slate-500";
  }
  return "cyan-500";
}
