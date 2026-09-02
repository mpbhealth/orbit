"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Bell, 
  AtSign, 
  AlertTriangle,
  CheckSquare,
  Clock,
  ArrowRight,
  Inbox,
  Ticket,
  Users,
  TrendingUp,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";

type ConsoleType = "alerts" | "queues" | "myWork";

interface LiveConsoleStripProps {
  type: ConsoleType;
  stationId: string;
}

interface ConsoleItem {
  id: string;
  type: string;
  title: string;
  subtitle?: string;
  timestamp?: string;
  priority?: "high" | "medium" | "low";
  status?: string;
  count?: number;
  href?: string;
}

export function LiveConsoleStrip({ type, stationId }: LiveConsoleStripProps) {
  const [items, setItems] = useState<ConsoleItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => {
    // Simulate loading data - in production, this would fetch from API
    const loadData = async () => {
      setIsLoading(true);
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Mock data based on console type
      const mockData = getMockData(type);
      setItems(mockData);
      setIsLoading(false);
    };

    loadData();
  }, [type, stationId]);

  if (isLoading) {
    return (
      <div className="orbit-panel p-6 min-h-[200px] flex items-center justify-center">
        <Loader2 className="w-5 h-5 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="orbit-panel">
      {/* Filter Tabs */}
      <div className="flex items-center gap-1 p-2 border-b border-border">
        {getFilters(type).map(f => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "px-3 py-1.5 text-xs font-semibold rounded-lg transition-all",
              filter === f.id
                ? "bg-background text-foreground shadow-sm"
                : "text-foreground/70 hover:text-foreground hover:bg-muted"
            )}
          >
            {f.label}
            {"count" in f && f.count !== undefined && (
              <span className={cn(
                "ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold",
                filter === f.id ? "bg-muted text-foreground" : "bg-muted/80 text-foreground/80"
              )}>
                {f.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Console Content */}
      <ScrollArea className="h-[250px]">
        <div className="p-2 space-y-1">
          {items.length === 0 ? (
            <EmptyState type={type} />
          ) : (
            <AnimatePresence mode="popLayout">
              {items.map((item, index) => (
                <ConsoleItemCard 
                  key={item.id} 
                  item={item} 
                  type={type}
                  index={index}
                />
              ))}
            </AnimatePresence>
          )}
        </div>
      </ScrollArea>

      {/* View All Footer */}
      {items.length > 0 && (
        <div className="p-2 border-t border-border/50">
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground hover:text-foreground text-xs"
          >
            View all {getTypeLabel(type).toLowerCase()}
            <ChevronRight className="w-3 h-3 ml-1" />
          </Button>
        </div>
      )}
    </div>
  );
}

function ConsoleItemCard({ 
  item, 
  type, 
  index 
}: { 
  item: ConsoleItem; 
  type: ConsoleType;
  index: number;
}) {
  const getIcon = () => {
    switch (item.type) {
      case "mention": return AtSign;
      case "assignment": return Users;
      case "alert": return AlertTriangle;
      case "notification": return Bell;
      case "ticket": return Ticket;
      case "lead": return TrendingUp;
      case "task": return CheckSquare;
      case "approval": return Clock;
      default: return Inbox;
    }
  };

  const Icon = getIcon();

  const priorityStyles = {
    high: "border-l-rose-500",
    medium: "border-l-amber-500",
    low: "border-l-slate-500",
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 10 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        "group flex items-start gap-3 p-3 rounded-lg",
        "bg-muted hover:bg-muted/80",
        "border border-border border-l-2",
        "cursor-pointer transition-all",
        item.priority && priorityStyles[item.priority]
      )}
    >
      <div className={cn(
        "flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center",
        type === "alerts" && "bg-amber-500/10 text-amber-500 dark:text-amber-400",
        type === "queues" && "bg-violet-500/10 text-violet-500 dark:text-violet-400",
        type === "myWork" && "bg-emerald-500/10 text-emerald-500 dark:text-emerald-400",
      )}>
        <Icon className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-foreground truncate">
            {item.title}
          </p>
          {item.timestamp && (
            <span className="flex-shrink-0 text-[10px] text-muted-foreground">
              {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
            </span>
          )}
        </div>
        {item.subtitle && (
          <p className="text-xs text-foreground/70 truncate mt-0.5">
            {item.subtitle}
          </p>
        )}
        {item.status && (
          <span className={cn(
            "inline-block mt-1.5 px-2 py-0.5 rounded text-[10px] font-semibold border",
            item.status === "urgent" && "bg-rose-500/25 text-rose-200 border-rose-400/40",
            item.status === "pending" && "bg-amber-500/25 text-amber-200 border-amber-400/40",
            item.status === "new" && "bg-cyan-500/25 text-cyan-200 border-cyan-400/40",
            item.status === "in_progress" && "bg-violet-500/25 text-violet-200 border-violet-400/40",
            !["urgent", "pending", "new", "in_progress"].includes(item.status) &&
              "bg-muted text-foreground border-border",
          )}>
            {item.status.replace("_", " ")}
          </span>
        )}
      </div>

      <ArrowRight className="flex-shrink-0 w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
    </motion.div>
  );
}

function EmptyState({ type }: { type: ConsoleType }) {
  const configs = {
    alerts: {
      icon: Bell,
      title: "All caught up!",
      description: "No alerts or mentions right now",
    },
    queues: {
      icon: Inbox,
      title: "Queue is empty",
      description: "No items waiting for your attention",
    },
    myWork: {
      icon: CheckSquare,
      title: "All done!",
      description: "No tasks assigned to you",
    },
  };

  const config = configs[type];
  const Icon = config.icon;

  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className={cn(
        "w-10 h-10 rounded-xl flex items-center justify-center mb-3",
        type === "alerts" && "bg-amber-500/10",
        type === "queues" && "bg-violet-500/10",
        type === "myWork" && "bg-emerald-500/10",
      )}>
        <Icon className={cn(
          "w-5 h-5",
          type === "alerts" && "text-amber-500 dark:text-amber-400",
          type === "queues" && "text-violet-500 dark:text-violet-400",
          type === "myWork" && "text-emerald-500 dark:text-emerald-400",
        )} />
      </div>
      <p className="text-sm font-medium text-foreground">{config.title}</p>
      <p className="text-xs text-muted-foreground mt-1">{config.description}</p>
    </div>
  );
}

function getFilters(type: ConsoleType) {
  switch (type) {
    case "alerts":
      return [
        { id: "all", label: "All", count: 5 },
        { id: "mentions", label: "Mentions", count: 3 },
        { id: "assignments", label: "Assignments", count: 2 },
      ];
    case "queues":
      return [
        { id: "all", label: "All", count: 8 },
        { id: "tickets", label: "Tickets", count: 5 },
        { id: "leads", label: "Leads", count: 3 },
      ];
    case "myWork":
      return [
        { id: "all", label: "All", count: 12 },
        { id: "today", label: "Today", count: 4 },
        { id: "overdue", label: "Overdue", count: 2 },
      ];
    default:
      return [{ id: "all", label: "All" }];
  }
}

function getTypeLabel(type: ConsoleType) {
  switch (type) {
    case "alerts": return "Alerts";
    case "queues": return "Queue Items";
    case "myWork": return "Tasks";
    default: return "Items";
  }
}

function getMockData(type: ConsoleType): ConsoleItem[] {
  switch (type) {
    case "alerts":
      return [
        {
          id: "1",
          type: "mention",
          title: "@you in #general",
          subtitle: "Sarah: Can you review the new member onboarding flow?",
          timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
        },
        {
          id: "2",
          type: "assignment",
          title: "New task assigned",
          subtitle: "Update compliance documentation",
          timestamp: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
          priority: "high",
        },
        {
          id: "3",
          type: "alert",
          title: "SLA Warning",
          subtitle: "Ticket #4521 approaching deadline",
          timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
          priority: "medium",
          status: "urgent",
        },
      ];
    case "queues":
      return [
        {
          id: "1",
          type: "ticket",
          title: "Member portal access issue",
          subtitle: "Priority: High • Member: John D.",
          timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
          priority: "high",
          status: "new",
        },
        {
          id: "2",
          type: "ticket",
          title: "Billing inquiry",
          subtitle: "Priority: Medium • Member: Lisa M.",
          timestamp: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
          priority: "medium",
          status: "pending",
        },
        {
          id: "3",
          type: "lead",
          title: "Quick Quote Request",
          subtitle: "Medicare Advantage • ZIP: 33401",
          timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
          status: "new",
        },
      ];
    case "myWork":
      return [
        {
          id: "1",
          type: "task",
          title: "Complete Q4 compliance training",
          subtitle: "HR Tasks • Due today",
          priority: "high",
          status: "in_progress",
        },
        {
          id: "2",
          type: "task",
          title: "Review new hire documentation",
          subtitle: "Onboarding • Due tomorrow",
          priority: "medium",
        },
        {
          id: "3",
          type: "approval",
          title: "Expense report approval",
          subtitle: "Finance • Requested by Mike T.",
          timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
          status: "pending",
        },
        {
          id: "4",
          type: "task",
          title: "Update member contact information",
          subtitle: "Member Services • Overdue",
          priority: "high",
          status: "urgent",
        },
      ];
    default:
      return [];
  }
}

