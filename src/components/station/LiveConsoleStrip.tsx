"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  AtSign,
  AlertTriangle,
  CheckSquare,
  Clock,
  ArrowRight,
  Inbox,
  Users,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import {
  getStationAlerts,
  getStationMyWork,
  type StationAlertRow,
  type StationWorkRow,
} from "@/lib/actions/station";
import { APP } from "@/lib/nav";

type ConsoleType = "alerts" | "myWork";

interface ConsoleItem {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  timestamp?: string;
  href: string;
  unread?: boolean;
  dueDate?: string | null;
}

interface LiveConsoleStripProps {
  type: ConsoleType;
  workspaceId: string;
}

export function LiveConsoleStrip({ type, workspaceId }: LiveConsoleStripProps) {
  const router = useRouter();
  const [items, setItems] = useState<ConsoleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      if (type === "alerts") {
        const rows = await getStationAlerts(workspaceId);
        if (!cancelled) {
          setItems(
            rows.map((row: StationAlertRow) => ({
              id: row.id,
              type: row.type,
              title: row.title,
              subtitle: row.subtitle,
              timestamp: row.timestamp,
              href: row.href,
              unread: row.unread,
            }))
          );
        }
      } else {
        const rows = await getStationMyWork(workspaceId);
        if (!cancelled) {
          setItems(
            rows.map((row: StationWorkRow) => ({
              id: row.id,
              type: "task",
              title: row.title,
              subtitle: row.subtitle,
              dueDate: row.dueDate,
              href: row.href,
            }))
          );
        }
      }
      if (!cancelled) setIsLoading(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [type, workspaceId]);

  const today = new Date().toISOString().slice(0, 10);
  const filtered = useMemo(() => {
    if (filter === "all") return items;
    if (type === "alerts") {
      if (filter === "mentions") return items.filter((item) => item.type === "mention");
      if (filter === "assignments") return items.filter((item) => item.type === "assignment");
    }
    if (type === "myWork") {
      if (filter === "today") return items.filter((item) => item.dueDate === today);
      if (filter === "overdue") return items.filter((item) => item.dueDate && item.dueDate < today);
    }
    return items;
  }, [filter, items, today, type]);

  const filters =
    type === "alerts"
      ? [
          { id: "all", label: "All", count: items.length },
          { id: "mentions", label: "Mentions", count: items.filter((item) => item.type === "mention").length },
          { id: "assignments", label: "Assignments", count: items.filter((item) => item.type === "assignment").length },
        ]
      : [
          { id: "all", label: "All", count: items.length },
          { id: "today", label: "Today", count: items.filter((item) => item.dueDate === today).length },
          { id: "overdue", label: "Overdue", count: items.filter((item) => item.dueDate && item.dueDate < today).length },
        ];

  if (isLoading) {
    return (
      <div className="orbit-panel flex min-h-[200px] items-center justify-center p-6">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="orbit-panel">
      <div className="flex items-center gap-1 border-b border-border p-2">
        {filters.map((entry) => (
          <button
            key={entry.id}
            onClick={() => setFilter(entry.id)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
              filter === entry.id
                ? "bg-background text-foreground shadow-sm"
                : "text-foreground/70 hover:bg-muted hover:text-foreground"
            )}
          >
            {entry.label}
            <span
              className={cn(
                "ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold",
                filter === entry.id ? "bg-muted text-foreground" : "bg-muted/80 text-foreground/80"
              )}
            >
              {entry.count}
            </span>
          </button>
        ))}
      </div>

      <ScrollArea className="h-[250px]">
        <div className="space-y-1 p-2">
          {filtered.length === 0 ? (
            <EmptyState type={type} />
          ) : (
            <AnimatePresence mode="popLayout">
              {filtered.map((item, index) => (
                <ConsoleItemCard
                  key={item.id}
                  item={item}
                  type={type}
                  index={index}
                  onOpen={() => router.push(item.href)}
                />
              ))}
            </AnimatePresence>
          )}
        </div>
      </ScrollArea>

      {items.length > 0 && (
        <div className="border-t border-border/50 p-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-xs text-muted-foreground hover:text-foreground"
            onClick={() => router.push(type === "alerts" ? APP.notifications : APP.myWork)}
          >
            View all {type === "alerts" ? "alerts" : "tasks"}
            <ChevronRight className="ml-1 h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}

function ConsoleItemCard({
  item,
  type,
  index,
  onOpen,
}: {
  item: ConsoleItem;
  type: ConsoleType;
  index: number;
  onOpen: () => void;
}) {
  const Icon =
    item.type === "mention"
      ? AtSign
      : item.type === "assignment"
        ? Users
        : item.type === "due_soon"
          ? AlertTriangle
          : item.type === "task"
            ? CheckSquare
            : item.type === "comment"
              ? Bell
              : Clock;

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ delay: index * 0.03 }}
      className={cn(
        "group flex w-full items-start gap-3 rounded-lg border border-border border-l-2 p-3 text-left",
        "bg-muted hover:bg-muted/80",
        item.unread ? "border-l-amber-500" : "border-l-transparent"
      )}
    >
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
          type === "alerts" && "bg-amber-500/10 text-amber-500",
          type === "myWork" && "bg-emerald-500/10 text-emerald-500"
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
          {item.timestamp && (
            <span className="shrink-0 text-[10px] text-muted-foreground">
              {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
            </span>
          )}
        </div>
        {item.subtitle && (
          <p className="mt-0.5 truncate text-xs text-foreground/70">{item.subtitle}</p>
        )}
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </motion.button>
  );
}

function EmptyState({ type }: { type: ConsoleType }) {
  const config =
    type === "alerts"
      ? { icon: Bell, title: "All caught up", description: "No alerts or mentions right now" }
      : { icon: Inbox, title: "No tasks assigned to you", description: "Items you own will show up here" };
  const Icon = config.icon;
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className={cn("mb-3 flex h-10 w-10 items-center justify-center rounded-xl", type === "alerts" ? "bg-amber-500/10" : "bg-emerald-500/10")}>
        <Icon className={cn("h-5 w-5", type === "alerts" ? "text-amber-500" : "text-emerald-500")} />
      </div>
      <p className="text-sm font-medium text-foreground">{config.title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{config.description}</p>
    </div>
  );
}
