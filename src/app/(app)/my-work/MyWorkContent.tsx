"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
  AtSign,
  User,
  LayoutGrid,
  ChevronRight,
  ArrowUpDown,
  Search,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { format, isToday, isPast, isTomorrow, isThisWeek, addDays } from "date-fns";
import { FeatureTip } from "@/components/learn/FeatureTip";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { LearnModeToggle } from "@/components/learn/LearnModeToggle";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";
import { useHelpOptional } from "@/providers/help-provider";
import { isCompletedStatus } from "@/lib/columns";

interface MyWorkItem {
  id: string;
  name: string;
  due_date: string | null;
  start_date: string | null;
  updated_at: string;
  board: {
    id: string;
    name: string;
    workspace_id: string;
    workspace: {
      id: string;
      name: string;
    };
  };
  group: {
    id: string;
    name: string;
  };
}

interface Notification {
  id: string;
  type: string;
  payload: any;
  created_at: string;
}

interface StatusCell {
  item_id: string;
  value: any;
  column?: { config?: unknown; type?: string };
}

interface MyWorkContentProps {
  initialData: {
    items: MyWorkItem[];
    notifications: Notification[];
    statusCells: StatusCell[];
  };
  userId: string;
}

type FilterTab = "all" | "today" | "overdue" | "upcoming" | "completed" | "mentioned";

export function MyWorkContent({ initialData, userId }: MyWorkContentProps) {
  const router = useRouter();
  const help = useHelpOptional();
  const updateChecklist = help?.updateChecklist;
  const myWorkDone = Boolean(help?.state.checklist.mywork);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"due_date" | "updated_at" | "name">("due_date");

  useEffect(() => {
    if (!updateChecklist || myWorkDone) return;
    void updateChecklist("mywork", true);
  }, [myWorkDone, updateChecklist]);

  // Create a map of item statuses
  const statusMap = useMemo(() => {
    const map = new Map<string, string>();
    initialData.statusCells.forEach((cell) => {
      const column = Array.isArray(cell.column) ? cell.column[0] : cell.column;
      const config = column?.config;
      if (isCompletedStatus(cell.value, config)) {
        map.set(cell.item_id, "done");
        return;
      }
      if (cell.value) {
        map.set(cell.item_id, "open");
      }
    });
    return map;
  }, [initialData.statusCells]);

  // Categorize items
  const categorizedItems = useMemo(() => {
    const today: MyWorkItem[] = [];
    const overdue: MyWorkItem[] = [];
    const upcoming: MyWorkItem[] = [];
    const completed: MyWorkItem[] = [];
    const all: MyWorkItem[] = [];

    initialData.items.forEach((item) => {
      const status = statusMap.get(item.id) || "";
      const isCompleted = status.includes("done") || status.includes("complete");

      if (isCompleted) {
        completed.push(item);
      } else if (item.due_date) {
        const dueDate = new Date(item.due_date);
        if (isToday(dueDate)) {
          today.push(item);
        } else if (isPast(dueDate)) {
          overdue.push(item);
        } else {
          upcoming.push(item);
        }
      } else {
        upcoming.push(item);
      }

      all.push(item);
    });

    return { today, overdue, upcoming, completed, all };
  }, [initialData.items, statusMap]);

  // Get mentioned items from notifications
  const mentionedItems = useMemo(() => {
    return initialData.notifications
      .filter((n) => n.type === "mention" || n.type === "assignment")
      .map((n) => n.payload);
  }, [initialData.notifications]);

  // Filter and sort items
  const displayItems = useMemo(() => {
    let items: MyWorkItem[] = [];

    switch (activeTab) {
      case "today":
        items = categorizedItems.today;
        break;
      case "overdue":
        items = categorizedItems.overdue;
        break;
      case "upcoming":
        items = categorizedItems.upcoming;
        break;
      case "completed":
        items = categorizedItems.completed;
        break;
      default:
        items = categorizedItems.all;
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.board.name.toLowerCase().includes(query)
      );
    }

    // Sort
    items = [...items].sort((a, b) => {
      switch (sortBy) {
        case "due_date":
          if (!a.due_date && !b.due_date) return 0;
          if (!a.due_date) return 1;
          if (!b.due_date) return -1;
          return new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
        case "updated_at":
          return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        case "name":
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });

    return items;
  }, [activeTab, categorizedItems, searchQuery, sortBy]);

  const handleItemClick = (item: MyWorkItem) => {
    router.push(`/workspaces/${item.board.workspace_id}/boards/${item.board.id}`);
  };

  const tabs: { id: FilterTab; label: string; icon: React.ElementType; count: number }[] = [
    { id: "all", label: "All Tasks", icon: User, count: categorizedItems.all.length },
    { id: "today", label: "Today", icon: Calendar, count: categorizedItems.today.length },
    { id: "overdue", label: "Overdue", icon: AlertCircle, count: categorizedItems.overdue.length },
    { id: "upcoming", label: "Upcoming", icon: Clock, count: categorizedItems.upcoming.length },
    { id: "completed", label: "Completed", icon: CheckCircle2, count: categorizedItems.completed.length },
    { id: "mentioned", label: "Mentioned", icon: AtSign, count: mentionedItems.length },
  ];

  return (
    <div className="flex-1 flex flex-col">
      <ChecklistOnVisit itemId="mywork" />
      {/* Header */}
      <div className="border-b bg-card/50">
        <div className="px-4 py-4 sm:px-6 sm:py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold flex items-center gap-3">
                <div className="p-2 rounded-xl bg-primary/10">
                  <User className="w-6 h-6 text-primary" />
                </div>
                My Work
              </h1>
              <p className="text-muted-foreground mt-1">
                All your tasks, deadlines, and mentions in one place
              </p>
            </div>
            <div className="flex items-center gap-2">
              <LearnModeToggle />
              <HelpBeacon lessonId="mywork.inbox" />
              <Button variant="outline" size="sm" className="gap-2">
                <Sparkles className="w-4 h-4" />
                AI Summary
              </Button>
            </div>
          </div>

          {/* Search and Sort */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-0 flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const sorts: ("due_date" | "updated_at" | "name")[] = ["due_date", "updated_at", "name"];
                const currentIndex = sorts.indexOf(sortBy);
                setSortBy(sorts[(currentIndex + 1) % sorts.length]);
              }}
              className="gap-2"
            >
              <ArrowUpDown className="w-4 h-4" />
              {sortBy === "due_date" && "Due Date"}
              {sortBy === "updated_at" && "Recently Updated"}
              {sortBy === "name" && "Name"}
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-6">
          <LearnSpot id="mywork.tabs" className="block">
          <FeatureTip tipId="mywork.overdue">
          <div className="flex gap-1 -mb-px overflow-x-auto scrollbar-hide" data-tour="mywork-tabs">
            {tabs.map((tab) => {
              const button = (
              <button
                key={tab.id}
                data-tour={tab.id === "overdue" ? "mywork-overdue" : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors",
                  activeTab === tab.id
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
              >
                <tab.icon className={cn(
                  "w-4 h-4",
                  tab.id === "overdue" && tab.count > 0 && "text-red-500"
                )} />
                {tab.label}
                {tab.count > 0 && (
                  <Badge
                    variant={tab.id === "overdue" && tab.count > 0 ? "destructive" : "secondary"}
                    className="ml-1 h-5 px-1.5"
                  >
                    {tab.count}
                  </Badge>
                )}
              </button>
              );
              return tab.id === "overdue" ? (
                <LearnSpot key={tab.id} id="mywork.overdue">
                  {button}
                </LearnSpot>
              ) : (
                button
              );
            })}
          </div>
          </FeatureTip>
          </LearnSpot>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 sm:p-6">
        {displayItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <CheckCircle2 className="w-12 h-12 mb-4 text-emerald-500" />
            <p className="text-lg font-medium">You&apos;re all caught up!</p>
            <p className="text-sm">
              {activeTab === "overdue"
                ? "No overdue tasks"
                : activeTab === "today"
                ? "No tasks due today"
                : "No tasks to show"}
            </p>
            <Link href="/learn/mywork.inbox" className="mt-3 text-sm font-medium text-primary hover:underline">
              Learn more about My Work
            </Link>
          </div>
        ) : (
          <div className="space-y-2 max-w-4xl">
            {displayItems.map((item, index) => (
              <MyWorkItemRow
                key={item.id}
                item={item}
                status={statusMap.get(item.id)}
                onClick={() => handleItemClick(item)}
                index={index}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface MyWorkItemRowProps {
  item: MyWorkItem;
  status?: string;
  onClick: () => void;
  index: number;
}

function MyWorkItemRow({ item, status, onClick, index }: MyWorkItemRowProps) {
  const isCompleted = status?.includes("done") || status?.includes("complete");
  const isOverdue = item.due_date && isPast(new Date(item.due_date)) && !isCompleted;

  const formatDueDate = (dateStr: string) => {
    const date = new Date(dateStr);
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    if (isPast(date)) return `${Math.ceil((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24))}d overdue`;
    if (isThisWeek(date)) return format(date, "EEEE");
    return format(date, "MMM d");
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 p-2.5 rounded-md text-left",
        "border border-border/50 hover:border-border",
        "bg-card hover:bg-accent/50 transition-all group",
        "orbit-stagger"
      )}
      style={{ animationDelay: `${index * 30}ms` }}
    >
      {/* Status indicator */}
      <div
        className={cn(
          "w-3 h-3 rounded-full flex-shrink-0",
          isCompleted && "bg-emerald-500",
          isOverdue && "bg-red-500",
          !isCompleted && !isOverdue && item.due_date && isToday(new Date(item.due_date)) && "bg-amber-500",
          !isCompleted && !isOverdue && (!item.due_date || !isToday(new Date(item.due_date))) && "bg-muted-foreground/50"
        )}
      />

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className={cn(
          "font-medium truncate",
          isCompleted && "line-through text-muted-foreground"
        )}>
          {item.name}
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <LayoutGrid className="w-3 h-3" />
            {item.board.name}
          </span>
          <span>•</span>
          <span>{item.group.name}</span>
          <span>•</span>
          <span>{item.board.workspace.name}</span>
        </div>
      </div>

      {/* Due date */}
      {item.due_date && (
        <div className={cn(
          "flex items-center gap-1.5 text-sm flex-shrink-0",
          isOverdue && "text-red-500 font-medium",
          !isOverdue && isToday(new Date(item.due_date)) && "text-amber-500 font-medium",
          !isOverdue && !isToday(new Date(item.due_date)) && "text-muted-foreground"
        )}>
          <Calendar className="w-3.5 h-3.5" />
          {formatDueDate(item.due_date)}
        </div>
      )}

      {/* Arrow */}
      <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
    </button>
  );
}

