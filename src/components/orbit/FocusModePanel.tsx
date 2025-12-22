"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  X,
  Focus,
  Calendar,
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
    <div className="orbit-panel-elevated w-[400px] max-h-[500px] overflow-hidden flex flex-col orbit-noise">
      {/* Header with cyan accent line */}
      <div className="relative">
        <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" />
        
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2 text-sm font-medium">
            <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-cyan-400/15">
              <Focus className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <span className="text-slate-200">Focus Mode</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/[0.06] transition-colors text-slate-400 hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-2 border-b border-white/[0.06] bg-white/[0.02]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all duration-200",
              activeTab === tab.id
                ? "bg-cyan-400/10 border border-cyan-400/20 text-cyan-300"
                : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04] border border-transparent"
            )}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            {tab.count > 0 && (
              <span className={cn(
                "min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[10px] font-bold",
                tab.id === "overdue" && tab.count > 0
                  ? "bg-rose-500/20 text-rose-400"
                  : activeTab === tab.id
                  ? "bg-cyan-400/20 text-cyan-300"
                  : "bg-white/10 text-slate-400"
              )}>
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-2 orbit-scrollbar">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-400/60" />
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-400/10 mb-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            </div>
            <p className="font-medium text-slate-200">You're all caught up!</p>
            <p className="text-sm text-slate-500">No items in this category</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredItems.map((item, index) => (
              <motion.button
                key={item.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
                onClick={() => handleItemClick(item)}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-xl text-left",
                  "bg-white/[0.02] border border-transparent",
                  "hover:bg-white/[0.05] hover:border-white/[0.06]",
                  "transition-all duration-200 group"
                )}
              >
                <div className={cn(
                  "w-2.5 h-2.5 rounded-full flex-shrink-0",
                  item.category === "overdue" && "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.5)]",
                  item.category === "today" && "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]",
                  item.category === "mentioned" && "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]",
                  item.category === "upcoming" && "bg-slate-500"
                )} />
                
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-slate-200 truncate">{item.name}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>{item.boardName}</span>
                    {item.dueDate && (
                      <>
                        <span>•</span>
                        <span className={cn(
                          item.category === "overdue" && "text-rose-400 font-medium"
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
                
                <ChevronRight className="w-4 h-4 text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity" />
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-white/[0.06] bg-white/[0.02]">
        <button
          onClick={() => {
            router.push("/my-work");
            onClose();
          }}
          className="w-full text-center text-xs text-cyan-400 hover:text-cyan-300 transition-colors"
        >
          View all in My Work →
        </button>
      </div>
    </div>
  );
}
