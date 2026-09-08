"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { AtSign, MessageSquare, Bell, CheckCheck, Inbox } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { formatDistanceToNow } from "date-fns";

interface MentionsWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

interface Mention {
  id: string;
  type: "mention" | "comment" | "assignment";
  payload: Record<string, any>;
  read_at: string | null;
  created_at: string;
}

export function MentionsWidget({ workspaceId }: MentionsWidgetProps) {
  const supabase = useSupabaseClient();
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadMentions() {
      setIsLoading(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from("notifications")
          .select("*")
          .eq("user_id", user.id)
          .eq("workspace_id", workspaceId)
          .in("type", ["mention", "comment", "assignment"])
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;

        setMentions((data || []) as Mention[]);
      } catch (error) {
        console.error("Error loading mentions:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadMentions();
  }, [supabase, workspaceId]);

  const markAsRead = async (id: string) => {
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", id);

    setMentions((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, read_at: new Date().toISOString() } : m
      )
    );
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "mention":
        return AtSign;
      case "comment":
        return MessageSquare;
      default:
        return Bell;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-muted animate-pulse">
            <div className="w-8 h-8 rounded-lg bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-muted rounded" />
              <div className="h-3 w-1/2 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (mentions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-8">
        <div className="w-12 h-12 rounded-full bg-cyan-500/10 flex items-center justify-center mb-3">
          <Inbox className="w-6 h-6 text-cyan-700 dark:text-cyan-400" />
        </div>
        <p className="text-foreground font-medium">No mentions</p>
        <p className="text-sm text-muted-foreground">You&apos;re all caught up</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {mentions.map((mention, index) => {
        const Icon = getIcon(mention.type);
        const isUnread = !mention.read_at;

        return (
          <motion.button
            key={mention.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            onClick={() => isUnread && markAsRead(mention.id)}
            className={cn(
              "w-full flex items-start gap-3 p-3 rounded-xl text-left",
              isUnread
                ? "bg-cyan-500/5 border border-cyan-500/10"
                : "bg-muted/40 border border-transparent",
              "hover:bg-muted/70 transition-all"
            )}
          >
            <div
              className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                isUnread ? "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400" : "bg-muted text-muted-foreground"
              )}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p
                className={cn(
                  "text-sm truncate",
                  isUnread ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {mention.payload?.message || mention.payload?.item_name || "New notification"}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(mention.created_at), { addSuffix: true })}
              </p>
            </div>
            {isUnread && (
              <div className="w-2 h-2 rounded-full bg-cyan-400 shrink-0 mt-2" />
            )}
          </motion.button>
        );
      })}
    </div>
  );
}


