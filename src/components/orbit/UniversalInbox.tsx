"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Inbox,
  Bell,
  AtSign,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ExternalLink,
  Filter,
  X,
  RefreshCw,
  Loader2,
  ChevronRight,
  Hand,
  Zap,
  MessageSquare,
  Ticket,
  TrendingUp,
  Users,
  Check,
  Archive,
  MoreHorizontal,
  Megaphone,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { formatDistanceToNow, differenceInMinutes, isPast } from "date-fns";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import Link from "next/link";
import { isApprovalNeededStatus } from "@/lib/columns";

// ============================================================================
// TYPES
// ============================================================================

type InboxItemType = 
  | "mention" 
  | "assignment" 
  | "approval" 
  | "escalation" 
  | "signal" 
  | "broadcast"
  | "due_soon"
  | "comment";

type InboxItemSeverity = "info" | "warning" | "critical";

interface UniversalInboxItem {
  id: string;
  type: InboxItemType;
  title: string;
  description?: string;
  source: string;
  severity: InboxItemSeverity;
  isBlocking: boolean; // Does this block someone else's work?
  slaMinutesRemaining?: number;
  href?: string;
  actionable: boolean;
  actions?: InboxAction[];
  createdAt: Date;
  readAt?: Date;
  metadata?: Record<string, unknown>;
}

interface InboxAction {
  id: string;
  label: string;
  icon: React.ElementType;
  variant: "primary" | "secondary" | "destructive";
  action: () => Promise<void>;
}

type InboxFilter = "all" | "blocking" | "sla_risk" | "unread" | "mentions" | "approvals";

// ============================================================================
// COMPONENT
// ============================================================================

interface UniversalInboxProps {
  onClose?: () => void;
  maxHeight?: string;
  /** Compact mode for embedding */
  compact?: boolean;
}

export function UniversalInbox({ onClose, maxHeight = "600px", compact = false }: UniversalInboxProps) {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const { currentWorkspace } = useWorkspace();

  const [items, setItems] = useState<UniversalInboxItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Fetch all inbox data
  const fetchInboxItems = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);

    const allItems: UniversalInboxItem[] = [];

    try {
      // 1. Fetch notifications
      const { data: notifications } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      notifications?.forEach((n: any) => {
        const payload = n.payload as Record<string, unknown>;
        allItems.push({
          id: n.id,
          type: mapNotificationType(n.type),
          title: getNotificationTitle(n.type, payload),
          description: getNotificationDescription(n.type, payload),
          source: "Orbit",
          severity: getNotificationSeverity(n.type, payload),
          isBlocking: n.type === "approval_request" || n.type === "assignment",
          href: getNotificationHref(n, currentWorkspace?.id),
          actionable: !n.read_at,
          createdAt: new Date(n.created_at),
          readAt: n.read_at ? new Date(n.read_at) : undefined,
          metadata: { notificationId: n.id },
        });
      });

      // 2. Fetch broadcasts (if workspace)
      if (currentWorkspace) {
        const now = new Date().toISOString();
        const { data: broadcasts } = await supabase
          .from("broadcasts")
          .select("*")
          .eq("workspace_id", currentWorkspace.id)
          .eq("status", "active")
          .or(`publish_at.is.null,publish_at.lte.${now}`)
          .or(`expires_at.is.null,expires_at.gte.${now}`)
          .order("priority", { ascending: false });

        // Check acknowledgements
        // Note: broadcast_acknowledgements table may not be in generated types
        const { data: acks } = await (supabase as any)
          .from("broadcast_acknowledgements")
          .select("broadcast_id")
          .eq("user_id", user.id)
          .in("broadcast_id", broadcasts?.map((b: any) => b.id) || []);

        const ackedIds = new Set(acks?.map((a: any) => a.broadcast_id) || []);

        broadcasts?.forEach((b: any) => {
          if (!ackedIds.has(b.id)) {
            allItems.push({
              id: `broadcast-${b.id}`,
              type: "broadcast",
              title: b.title,
              description: b.body,
              source: "Announcements",
              severity: b.priority === "critical" ? "critical" : b.priority === "warning" ? "warning" : "info",
              isBlocking: b.requires_acknowledgement,
              actionable: b.requires_acknowledgement,
              createdAt: new Date(b.created_at),
              metadata: { broadcastId: b.id },
              actions: b.requires_acknowledgement ? [{
                id: "ack",
                label: "Acknowledge",
                icon: Check,
                variant: "primary",
                action: async () => {
                  // Note: acknowledge_broadcast RPC may not be in generated types
                  await (supabase as any).rpc("acknowledge_broadcast", {
                    p_broadcast_id: b.id,
                    p_user_id: user.id,
                  });
                },
              }] : undefined,
            });
          }
        });

        // 3. Fetch pending approvals from status cells (board_items has no column_values)
        const { data: pendingItems } = await supabase
          .from("board_items")
          .select(`
            id,
            name,
            due_date,
            board:boards!inner (id, name, workspace_id),
            item_cells (
              value,
              board_columns!inner (key, type, config)
            )
          `)
          .eq("board.workspace_id", currentWorkspace.id)
          .is("deleted_at", null)
          .limit(200);

        const pendingApprovals = (pendingItems ?? []).filter((item) => {
          const cells = (item as { item_cells?: Array<{
            value: unknown;
            board_columns?: { key?: string; type?: string; config?: unknown } | Array<{
              key?: string;
              type?: string;
              config?: unknown;
            }>;
          }> }).item_cells ?? [];
          return cells.some((cell) => {
            const column = Array.isArray(cell.board_columns)
              ? cell.board_columns[0]
              : cell.board_columns;
            if (!column || (column.type !== "status" && column.key !== "status")) return false;
            return isApprovalNeededStatus(cell.value, column.config);
          });
        });

        pendingApprovals.forEach((item: any) => {
          allItems.push({
            id: `approval-${item.id}`,
            type: "approval",
            title: `Approval needed: ${item.name}`,
            description: `From ${item.board?.name}`,
            source: item.board?.name || "Board",
            severity: item.due_date && isPast(new Date(item.due_date)) ? "critical" : "warning",
            isBlocking: true,
            href: `/workspaces/${currentWorkspace.id}/boards/${item.board?.id}`,
            actionable: true,
            createdAt: new Date(),
            slaMinutesRemaining: item.due_date 
              ? differenceInMinutes(new Date(item.due_date), new Date())
              : undefined,
            metadata: { itemId: item.id },
          });
        });

        // 4. Fetch integration signals for critical items
        // Note: integration_signals table may not be in generated types
        const { data: signals } = await (supabase as any)
          .from("integration_signals")
          .select(`
            id,
            signal_type,
            data,
            connection:integration_connections!inner (
              id,
              name,
              provider,
              workspace_id
            )
          `)
          .eq("integration_connections.workspace_id", currentWorkspace.id);

        signals?.forEach((signal: any) => {
          const data = signal.data as Record<string, any>;
          if (data.severity === "critical" || data.severity === "warning") {
            allItems.push({
              id: `signal-${signal.id}`,
              type: "signal",
              title: data.label || signal.signal_type.replace(/_/g, " "),
              description: `${data.count || 0} items from ${signal.connection?.name}`,
              source: signal.connection?.provider || "Integration",
              severity: data.severity,
              isBlocking: data.severity === "critical",
              href: data.href,
              actionable: true,
              createdAt: new Date(signal.fetched_at),
              metadata: { signalId: signal.id },
            });
          }
        });
      }

      // Sort: blocking first, then by severity, then by date
      allItems.sort((a, b) => {
        if (a.isBlocking !== b.isBlocking) return a.isBlocking ? -1 : 1;
        const severityOrder = { critical: 0, warning: 1, info: 2 };
        if (severityOrder[a.severity] !== severityOrder[b.severity]) {
          return severityOrder[a.severity] - severityOrder[b.severity];
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      });

      setItems(allItems);
      setLastRefresh(new Date());
    } catch (error) {
      console.error("Failed to fetch inbox items:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user, currentWorkspace, supabase]);

  useEffect(() => {
    fetchInboxItems();
  }, [fetchInboxItems]);

  // Filtered items
  const filteredItems = useMemo(() => {
    switch (filter) {
      case "blocking":
        return items.filter((i) => i.isBlocking);
      case "sla_risk":
        return items.filter((i) => i.slaMinutesRemaining !== undefined && i.slaMinutesRemaining < 60);
      case "unread":
        return items.filter((i) => !i.readAt);
      case "mentions":
        return items.filter((i) => i.type === "mention");
      case "approvals":
        return items.filter((i) => i.type === "approval");
      default:
        return items;
    }
  }, [items, filter]);

  // Stats
  const stats = useMemo(() => ({
    total: items.length,
    blocking: items.filter((i) => i.isBlocking).length,
    slaRisk: items.filter((i) => i.slaMinutesRemaining !== undefined && i.slaMinutesRemaining < 60).length,
    unread: items.filter((i) => !i.readAt).length,
  }), [items]);

  // Mark as read
  const handleMarkAsRead = async (item: UniversalInboxItem) => {
    if (item.metadata?.notificationId) {
      await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", item.metadata.notificationId);
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === item.id ? { ...i, readAt: new Date(), actionable: false } : i
      )
    );
  };

  // Archive/dismiss
  const handleDismiss = async (item: UniversalInboxItem) => {
    if (item.metadata?.notificationId) {
      await supabase
        .from("notifications")
        .delete()
        .eq("id", item.metadata.notificationId);
    }
    setItems((prev) => prev.filter((i) => i.id !== item.id));
  };

  const filters: { id: InboxFilter; label: string; count?: number }[] = [
    { id: "all", label: "All", count: stats.total },
    { id: "blocking", label: "Blocking Me", count: stats.blocking },
    { id: "sla_risk", label: "SLA Risk", count: stats.slaRisk },
    { id: "unread", label: "Unread", count: stats.unread },
    { id: "mentions", label: "Mentions" },
    { id: "approvals", label: "Approvals" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      className={cn(
        "orbit-panel-elevated overflow-hidden flex flex-col",
        compact ? "w-full" : "w-[480px]"
      )}
      style={{ maxHeight }}
    >
      {/* Header */}
      <div className="p-4 border-b border-border/50 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-violet-500/20 flex items-center justify-center">
              <Inbox className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Universal Inbox</h3>
              <p className="text-xs text-muted-foreground">
                {stats.total} items • {stats.blocking > 0 && <span className="text-amber-600 dark:text-amber-400">{stats.blocking} blocking</span>}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={fetchInboxItems}
              disabled={isLoading}
              className="h-8 w-8"
            >
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
            </Button>
            {onClose && (
              <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex gap-1 overflow-x-auto pb-1 -mx-1 px-1">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all",
                filter === f.id
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground border border-transparent"
              )}
            >
              {f.label}
              {f.count !== undefined && f.count > 0 && (
                <span className={cn(
                  "min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[10px] font-bold",
                  f.id === "blocking" && f.count > 0 && "bg-amber-500/20 text-amber-600 dark:text-amber-400",
                  f.id === "sla_risk" && f.count > 0 && "bg-rose-500/20 text-rose-600 dark:text-rose-400",
                  filter === f.id ? "bg-primary/20" : "bg-muted"
                )}>
                  {f.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="font-medium text-foreground mb-1">All clear!</p>
            <p className="text-sm text-muted-foreground">
              {filter === "blocking" && "Nothing blocking your team right now"}
              {filter === "sla_risk" && "No SLA risks detected"}
              {filter === "unread" && "You're all caught up"}
              {filter === "all" && "Your inbox is empty"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border/50">
            {filteredItems.map((item, index) => (
              <InboxItemCard
                key={item.id}
                item={item}
                index={index}
                onMarkAsRead={() => handleMarkAsRead(item)}
                onDismiss={() => handleDismiss(item)}
              />
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="p-3 border-t border-border/50 shrink-0 bg-muted/30">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Updated {formatDistanceToNow(lastRefresh, { addSuffix: true })}</span>
          <Link href="/notifications" className="text-primary hover:underline">
            View all notifications →
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================================
// INBOX ITEM CARD
// ============================================================================

function InboxItemCard({
  item,
  index,
  onMarkAsRead,
  onDismiss,
}: {
  item: UniversalInboxItem;
  index: number;
  onMarkAsRead: () => void;
  onDismiss: () => void;
}) {
  const [isActioning, setIsActioning] = useState(false);

  const typeConfig = getTypeConfig(item.type);
  const Icon = typeConfig.icon;

  const severityColors = {
    info: "border-l-cyan-500",
    warning: "border-l-amber-500",
    critical: "border-l-rose-500",
  };

  const handleAction = async (action: InboxAction) => {
    setIsActioning(true);
    try {
      await action.action();
      onMarkAsRead();
    } finally {
      setIsActioning(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.02 }}
      className={cn(
        "flex items-start gap-3 p-4 hover:bg-muted/50 transition-colors border-l-2",
        severityColors[item.severity],
        !item.readAt && "bg-primary/5"
      )}
    >
      {/* Icon */}
      <div className={cn(
        "flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center",
        typeConfig.bgColor
      )}>
        <Icon className={cn("w-4 h-4", typeConfig.textColor)} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-foreground truncate">
                {item.title}
              </p>
              {item.isBlocking && (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-600 dark:text-amber-400">
                  <Hand className="w-3 h-3" />
                  Blocking
                </span>
              )}
              {item.slaMinutesRemaining !== undefined && item.slaMinutesRemaining < 60 && (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-600 dark:text-rose-400">
                  <Clock className="w-3 h-3" />
                  {item.slaMinutesRemaining}m
                </span>
              )}
            </div>
            {item.description && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {item.description}
              </p>
            )}
            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
              <span>{item.source}</span>
              <span>•</span>
              <span>{formatDistanceToNow(item.createdAt, { addSuffix: true })}</span>
            </div>
          </div>

          {/* Actions Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0">
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {!item.readAt && (
                <DropdownMenuItem onClick={onMarkAsRead}>
                  <Check className="w-4 h-4 mr-2" />
                  Mark as read
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={onDismiss}>
                <Archive className="w-4 h-4 mr-2" />
                Dismiss
              </DropdownMenuItem>
              {item.href && (
                <DropdownMenuItem asChild>
                  <a href={item.href} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open
                  </a>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Quick Actions */}
        {item.actions && item.actions.length > 0 && (
          <div className="flex items-center gap-2 mt-2">
            {item.actions.map((action) => (
              <Button
                key={action.id}
                variant={action.variant === "primary" ? "default" : "outline"}
                size="sm"
                onClick={() => handleAction(action)}
                disabled={isActioning}
                className="h-7 text-xs"
              >
                {isActioning ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <>
                    <action.icon className="w-3 h-3 mr-1" />
                    {action.label}
                  </>
                )}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Unread indicator */}
      {!item.readAt && (
        <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-3" />
      )}
    </motion.div>
  );
}

// ============================================================================
// HELPERS
// ============================================================================

function getTypeConfig(type: InboxItemType): {
  icon: React.ElementType;
  bgColor: string;
  textColor: string;
} {
  const configs: Record<InboxItemType, { icon: React.ElementType; bgColor: string; textColor: string }> = {
    mention: { icon: AtSign, bgColor: "bg-cyan-500/10", textColor: "text-cyan-700 dark:text-cyan-400" },
    assignment: { icon: Users, bgColor: "bg-violet-500/10", textColor: "text-violet-600 dark:text-violet-400" },
    approval: { icon: CheckCircle2, bgColor: "bg-amber-500/10", textColor: "text-amber-600 dark:text-amber-400" },
    escalation: { icon: AlertTriangle, bgColor: "bg-rose-500/10", textColor: "text-rose-600 dark:text-rose-400" },
    signal: { icon: Zap, bgColor: "bg-emerald-500/10", textColor: "text-emerald-600 dark:text-emerald-400" },
    broadcast: { icon: Megaphone, bgColor: "bg-violet-500/10", textColor: "text-violet-600 dark:text-violet-400" },
    due_soon: { icon: Clock, bgColor: "bg-amber-500/10", textColor: "text-amber-600 dark:text-amber-400" },
    comment: { icon: MessageSquare, bgColor: "bg-cyan-500/10", textColor: "text-cyan-700 dark:text-cyan-400" },
  };
  return configs[type] || configs.mention;
}

function mapNotificationType(type: string): InboxItemType {
  const map: Record<string, InboxItemType> = {
    mention: "mention",
    assignment: "assignment",
    approval_request: "approval",
    status_change: "signal",
    due_soon: "due_soon",
    comment: "comment",
  };
  return map[type] || "mention";
}

function getNotificationTitle(type: string, payload: Record<string, unknown>): string {
  switch (type) {
    case "mention":
      return `${payload.mentionedByName} mentioned you`;
    case "assignment":
      return `Assigned: ${payload.itemName}`;
    case "approval_request":
      return `Approval needed: ${payload.itemName}`;
    case "status_change":
      return `Status changed: ${payload.itemName}`;
    case "due_soon":
      return `Due soon: ${payload.itemName}`;
    case "comment":
      return `New comment on ${payload.itemName}`;
    default:
      return "Notification";
  }
}

function getNotificationDescription(type: string, payload: Record<string, unknown>): string | undefined {
  switch (type) {
    case "mention":
      return `in "${payload.itemName}"`;
    case "assignment":
      return `by ${payload.assignedByName}`;
    case "status_change":
      return `${payload.oldStatus} → ${payload.newStatus}`;
    default:
      return payload.boardName as string | undefined;
  }
}

function getNotificationSeverity(type: string, payload: Record<string, unknown>): InboxItemSeverity {
  if (type === "approval_request") return "warning";
  if (type === "due_soon") {
    const dueDate = payload.dueDate as string | undefined;
    if (dueDate && isPast(new Date(dueDate))) return "critical";
    return "warning";
  }
  return "info";
}

function getNotificationHref(notification: any, workspaceId?: string): string | undefined {
  const payload = notification.payload as Record<string, unknown>;
  if (payload.boardId && workspaceId) {
    return `/workspaces/${workspaceId}/boards/${payload.boardId}`;
  }
  return undefined;
}

