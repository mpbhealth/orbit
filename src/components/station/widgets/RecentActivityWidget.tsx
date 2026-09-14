"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  FileText,
  MessageSquare,
  UserPlus,
  Trash2,
  Edit3,
  CheckCircle,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { mapProfilesById } from "@/lib/db/profile-map";
import { formatDistanceToNow } from "date-fns";

interface RecentActivityWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

interface Activity {
  id: string;
  entity_type: string;
  action: string;
  created_at: string;
  diff: Record<string, any>;
  actor_name?: string;
}

export function RecentActivityWidget({ workspaceId }: RecentActivityWidgetProps) {
  const supabase = useSupabaseClient();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadActivity() {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from("activity_log")
          .select("id, entity_type, action, created_at, diff, actor_id")
          .eq("workspace_id", workspaceId)
          .order("created_at", { ascending: false })
          .limit(10);

        if (error) throw error;

        const actors = await mapProfilesById(
          supabase,
          (data || []).map((row) => row.actor_id)
        );

        const formattedActivities = (data || []).map((activity) => ({
          id: activity.id,
          entity_type: activity.entity_type,
          action: activity.action,
          created_at: activity.created_at,
          diff:
            activity.diff && typeof activity.diff === "object" && !Array.isArray(activity.diff)
              ? activity.diff
              : {},
          actor_name:
            (activity.actor_id ? actors.get(activity.actor_id)?.full_name : null) || "Someone",
        }));

        setActivities(formattedActivities);
      } catch (error) {
        console.error("Error loading activity:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadActivity();
  }, [supabase, workspaceId]);

  const getActivityIcon = (entityType: string, action: string) => {
    if (action === "deleted") return Trash2;
    if (action === "created") {
      if (entityType === "comment") return MessageSquare;
      if (entityType === "member") return UserPlus;
      return FileText;
    }
    if (action === "updated") return Edit3;
    return FileText;
  };

  const getActivityColor = (action: string) => {
    switch (action) {
      case "created":
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
      case "updated":
        return "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400";
      case "deleted":
        return "bg-rose-500/10 text-rose-600 dark:text-rose-400";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  const getActivityLabel = (activity: Activity) => {
    const action = activity.action === "created" ? "created" : activity.action === "deleted" ? "deleted" : "updated";
    const entity = activity.entity_type;
    return `${activity.actor_name} ${action} a ${entity}`;
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 animate-pulse">
            <div className="w-8 h-8 rounded-lg bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 bg-muted rounded" />
              <div className="h-3 w-1/4 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-8">
        <div className="w-12 h-12 rounded-full bg-slate-500/10 flex items-center justify-center mb-3">
          <Clock className="w-6 h-6 text-muted-foreground" />
        </div>
        <p className="text-foreground font-medium">No recent activity</p>
        <p className="text-sm text-muted-foreground">Activity will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {activities.map((activity, index) => {
        const Icon = getActivityIcon(activity.entity_type, activity.action);
        const colorClass = getActivityColor(activity.action);

        return (
          <motion.div
            key={activity.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors"
          >
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", colorClass)}>
              <Icon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-foreground truncate">
                {getActivityLabel(activity)}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
              </p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}




