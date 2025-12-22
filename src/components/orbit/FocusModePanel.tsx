"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  X,
  Focus,
  Calendar,
  Clock,
  AlertCircle,
  CheckCircle2,
  Circle,
  AtSign,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useRouter } from "next/navigation";
import { format, isToday, isPast, isTomorrow } from "date-fns";

interface FocusModePanelProps {
  onClose: () => void;
}

interface FocusItem {
  id: string;
  name: string;
  boardName: string;
  boardId: string;
  workspaceId: string;
  status?: string;
  dueDate?: string;
  category: "today" | "overdue" | "upcoming" | "mentioned";
}

type FocusTab = "today" | "overdue" | "mentioned" | "all";

export function FocusModePanel({ onClose }: FocusModePanelProps) {
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();
  const { user } = useUser();
  const supabase = useSupabaseClient();
  
  const [activeTab, setActiveTab] = useState<FocusTab>("today");
  const [items, setItems] = useState<FocusItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user || !currentWorkspace) return;

    const fetchFocusItems = async () => {
      setIsLoading(true);
      const allItems: FocusItem[] = [];

      // Fetch items assigned to user
      const { data: assignedItems } = await supabase
        .from("board_items")
        .select(`
          id,
          name,
          due_date,
          board:boards!inner (
            id,
            name,
            workspace_id
          )
        `)
        .eq("assignee_id", user.id)
        .eq("boards.workspace_id", currentWorkspace.id)
        .is("deleted_at", null)
        .order("due_date", { ascending: true, nullsFirst: false });

      if (assignedItems) {
        assignedItems.forEach((item: any) => {
          let category: FocusItem["category"] = "upcoming";
          
          if (item.due_date) {
            const dueDate = new Date(item.due_date);
            if (isToday(dueDate)) {
              category = "today";
            } else if (isPast(dueDate)) {
              category = "overdue";
            }
          }

          allItems.push({
            id: item.id,
            name: item.name,
            boardName: item.board?.name || "Unknown",
            boardId: item.board?.id || "",
            workspaceId: item.board?.workspace_id || "",
            dueDate: item.due_date,
            category,
          });
        });
      }

      // Fetch mentioned items from notifications
      const { data: mentions } = await supabase
        .from("notifications")
        .select("payload")
        .eq("user_id", user.id)
        .eq("type", "mention")
        .is("read_at", null)
        .limit(10);

      if (mentions) {
        mentions.forEach((mention: any) => {
          const payload = mention.payload as any;
          if (payload.itemId && !allItems.find(i => i.id === payload.itemId)) {
            allItems.push({
              id: payload.itemId,
              name: payload.itemName || "Mentioned item",
              boardName: payload.boardName || "Unknown",
              boardId: payload.boardId || "",
              workspaceId: currentWorkspace.id,
              category: "mentioned",
            });
          }
        });
      }

      setItems(allItems);
      setIsLoading(false);
    };

    fetchFocusItems();
  }, [user, currentWorkspace, supabase]);

  const filteredItems = items.filter(item => {
    if (activeTab === "all") return true;
    return item.category === activeTab;
  });

  const tabs: { id: FocusTab; label: string; icon: React.ElementType; count: number }[] = [
    { id: "today", label: "Today", icon: Calendar, count: items.filter(i => i.category === "today").length },
    { id: "overdue", label: "Overdue", icon: AlertCircle, count: items.filter(i => i.category === "overdue").length },
    { id: "mentioned", label: "Mentioned", icon: AtSign, count: items.filter(i => i.category === "mentioned").length },
    { id: "all", label: "All", icon: Circle, count: items.length },
  ];

  const handleItemClick = (item: FocusItem) => {
    router.push(`/workspaces/${item.workspaceId}/boards/${item.boardId}`);
    onClose();
  };

  return (
    <div className={cn(
      "w-[400px] max-h-[500px] rounded-2xl overflow-hidden flex flex-col",
      "bg-background/95 dark:bg-background/90",
      "backdrop-blur-xl backdrop-saturate-150",
      "border border-border/50 dark:border-white/10",
      "shadow-2xl shadow-black/20",
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Focus className="w-4 h-4 text-indigo-500" />
          <span>Focus Mode</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-accent transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-2 border-b border-border/50 bg-muted/30">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors",
              activeTab === tab.id
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-background/50"
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            {tab.count > 0 && (
              <span className={cn(
                "min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[10px] font-bold",
                tab.id === "overdue" && tab.count > 0
                  ? "bg-red-500/20 text-red-500"
                  : "bg-primary/10 text-primary"
              )}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-2">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <CheckCircle2 className="w-10 h-10 mb-3 text-emerald-500" />
            <p className="font-medium">You're all caught up!</p>
            <p className="text-sm">No items in this category</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredItems.map((item) => (
              <motion.button
                key={item.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={() => handleItemClick(item)}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-lg text-left",
                  "hover:bg-accent transition-colors group"
                )}
              >
                <div className={cn(
                  "w-2 h-2 rounded-full flex-shrink-0",
                  item.category === "overdue" && "bg-red-500",
                  item.category === "today" && "bg-amber-500",
                  item.category === "mentioned" && "bg-blue-500",
                  item.category === "upcoming" && "bg-muted-foreground"
                )} />
                
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{item.name}</div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{item.boardName}</span>
                    {item.dueDate && (
                      <>
                        <span>•</span>
                        <span className={cn(
                          item.category === "overdue" && "text-red-500 font-medium"
                        )}>
                          {isToday(new Date(item.dueDate))
                            ? "Today"
                            : isTomorrow(new Date(item.dueDate))
                            ? "Tomorrow"
                            : format(new Date(item.dueDate), "MMM d")}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                
                <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-border/50 bg-muted/30">
        <button
          onClick={() => {
            router.push("/my-work");
            onClose();
          }}
          className="w-full text-center text-xs text-primary hover:underline"
        >
          View all in My Work →
        </button>
      </div>
    </div>
  );
}

