"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { LayoutGrid, ChevronRight, Plus, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import Link from "next/link";

interface BoardListWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

interface Board {
  id: string;
  name: string;
  description: string | null;
  itemCount: number;
}

export function BoardListWidget({ workspaceId }: BoardListWidgetProps) {
  const supabase = useSupabaseClient();
  const [boards, setBoards] = useState<Board[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadBoards() {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("boards")
          .select("id, name, description")
          .eq("workspace_id", workspaceId)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .limit(8);

        if (error) throw error;

        // Get item counts for each board
        const boardsWithCounts = await Promise.all(
          (data || []).map(async (board) => {
            const { count } = await supabase
              .from("board_items")
              .select("*", { count: "exact", head: true })
              .eq("board_id", board.id)
              .is("deleted_at", null);

            return {
              ...board,
              itemCount: count || 0,
            };
          })
        );

        setBoards(boardsWithCounts);
      } catch (error) {
        console.error("Error loading boards:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadBoards();
  }, [supabase, workspaceId]);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-muted animate-pulse">
            <div className="w-8 h-8 rounded-lg bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 bg-muted rounded" />
              <div className="h-3 w-1/4 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (boards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-8">
        <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center mb-3">
          <FolderOpen className="w-6 h-6 text-cyan-700 dark:text-cyan-400" />
        </div>
        <p className="text-foreground font-medium mb-1">No boards yet</p>
        <p className="text-sm text-muted-foreground mb-4">Create your first board to get started</p>
        <Link
          href={`/workspaces/${workspaceId}/boards`}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-xl",
            "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border border-cyan-500/20",
            "hover:bg-cyan-500/20 transition-all text-sm font-medium"
          )}
        >
          <Plus className="w-4 h-4" />
          Create Board
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {boards.map((board, index) => (
        <motion.div
          key={board.id}
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05 }}
        >
          <Link
            href={`/workspaces/${workspaceId}/boards/${board.id}`}
            className={cn(
              "flex items-center gap-3 p-3 rounded-xl group",
              "bg-muted/40 hover:bg-muted/70",
              "border border-transparent hover:border-border",
              "transition-all"
            )}
          >
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center shrink-0">
              <LayoutGrid className="w-4 h-4 text-cyan-700 dark:text-cyan-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground truncate group-hover:text-foreground transition-colors">
                {board.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {board.itemCount} {board.itemCount === 1 ? "item" : "items"}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>
        </motion.div>
      ))}

      {/* View All */}
      <Link
        href={`/workspaces/${workspaceId}/boards`}
        className={cn(
          "flex items-center justify-center gap-2 p-3 rounded-xl",
          "text-sm text-muted-foreground hover:text-foreground",
          "hover:bg-muted/40 transition-all"
        )}
      >
        View all boards
        <ChevronRight className="w-4 h-4" />
      </Link>
    </div>
  );
}




