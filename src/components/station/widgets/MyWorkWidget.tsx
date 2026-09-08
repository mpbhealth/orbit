"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { CheckSquare, Circle, Clock, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import Link from "next/link";

interface MyWorkWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

interface WorkItem {
  id: string;
  name: string;
  due_date: string | null;
  board_id: string;
  board_name: string;
  status?: string;
}

export function MyWorkWidget({ workspaceId }: MyWorkWidgetProps) {
  const supabase = useSupabaseClient();
  const [items, setItems] = useState<WorkItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadItems() {
      setIsLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from("board_items")
          .select(`
            id,
            name,
            due_date,
            board_id,
            boards!inner(name, workspace_id)
          `)
          .eq("assignee_id", user.id)
          .eq("boards.workspace_id", workspaceId)
          .is("deleted_at", null)
          .order("due_date", { ascending: true, nullsFirst: false })
          .limit(10);

        if (error) throw error;

        const workItems: WorkItem[] = (data || []).map((item: any) => ({
          id: item.id,
          name: item.name,
          due_date: item.due_date,
          board_id: item.board_id,
          board_name: item.boards?.name || "Unknown Board",
        }));

        setItems(workItems);
      } catch (error) {
        console.error("Error loading work items:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadItems();
  }, [supabase, workspaceId]);

  const getDueDateLabel = (date: string | null) => {
    if (!date) return null;
    const today = new Date().toISOString().split("T")[0];
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
    
    if (date < today) return { label: "Overdue", color: "text-rose-600 dark:text-rose-400" };
    if (date === today) return { label: "Today", color: "text-amber-600 dark:text-amber-400" };
    if (date === tomorrow) return { label: "Tomorrow", color: "text-cyan-700 dark:text-cyan-400" };
    
    return {
      label: new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      color: "text-muted-foreground",
    };
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-muted animate-pulse">
            <div className="w-5 h-5 rounded bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-muted rounded" />
              <div className="h-3 w-1/2 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-8">
        <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center mb-3">
          <Inbox className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
        </div>
        <p className="text-foreground font-medium">All caught up!</p>
        <p className="text-sm text-muted-foreground">No tasks assigned to you</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((item, index) => {
        const dueInfo = getDueDateLabel(item.due_date);
        
        return (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <Link
              href={`/workspaces/${workspaceId}/boards/${item.board_id}`}
              className={cn(
                "flex items-center gap-3 p-3 rounded-xl",
                "bg-muted/40 hover:bg-muted/70",
                "border border-transparent hover:border-border",
                "transition-all group"
              )}
            >
              <Circle className="w-5 h-5 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground truncate group-hover:text-foreground transition-colors">
                  {item.name}
                </p>
                <p className="text-xs text-muted-foreground">{item.board_name}</p>
              </div>
              {dueInfo && (
                <div className="flex items-center gap-1.5">
                  <Clock className={cn("w-3 h-3", dueInfo.color)} />
                  <span className={cn("text-xs", dueInfo.color)}>{dueInfo.label}</span>
                </div>
              )}
              <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}




