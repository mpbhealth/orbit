"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Sun, Moon, Calendar, CheckCircle2, AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useSupabaseClient } from "@/providers/supabase-provider";

interface MissionBriefingWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

export function MissionBriefingWidget({ workspaceId }: MissionBriefingWidgetProps) {
  const supabase = useSupabaseClient();
  const [stats, setStats] = useState({
    todayTasks: 0,
    overdueTasks: 0,
    completedToday: 0,
    mentions: 0,
  });
  const [greeting, setGreeting] = useState("Welcome");
  const [todayLabel, setTodayLabel] = useState("Today");
  const [isNight, setIsNight] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    setIsNight(hour >= 18 || hour < 6);
    setTodayLabel(
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    );
  }, []);

  useEffect(() => {
    async function loadStats() {
      setIsLoading(true);
      try {
        const today = new Date().toISOString().split("T")[0];
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Get items due today
        const { count: todayCount } = await supabase
          .from("board_items")
          .select("*", { count: "exact", head: true })
          .eq("assignee_id", user.id)
          .eq("due_date", today)
          .is("deleted_at", null);

        // Get overdue items
        const { count: overdueCount } = await supabase
          .from("board_items")
          .select("*", { count: "exact", head: true })
          .eq("assignee_id", user.id)
          .lt("due_date", today)
          .is("deleted_at", null);

        // Get unread mentions
        const { count: mentionsCount } = await supabase
          .from("notifications")
          .select("*", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("workspace_id", workspaceId)
          .eq("type", "mention")
          .is("read_at", null);

        setStats({
          todayTasks: todayCount || 0,
          overdueTasks: overdueCount || 0,
          completedToday: 0,
          mentions: mentionsCount || 0,
        });
      } catch (error) {
        console.error("Error loading mission stats:", error);
      } finally {
        setIsLoading(false);
      }
    }

    loadStats();
  }, [supabase, workspaceId]);

  const TimeIcon = isNight ? Moon : Sun;

  return (
    <div className="h-full flex flex-col">
      {/* Greeting */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400/20 to-orange-500/20 flex items-center justify-center">
          <TimeIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">{greeting}</h3>
          <p className="text-sm text-muted-foreground" suppressHydrationWarning>
            {todayLabel}
          </p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 flex-1">
        <StatCard
          icon={Calendar}
          label="Due Today"
          value={stats.todayTasks}
          color="cyan"
          isLoading={isLoading}
        />
        <StatCard
          icon={AlertCircle}
          label="Overdue"
          value={stats.overdueTasks}
          color="rose"
          isLoading={isLoading}
          highlight={stats.overdueTasks > 0}
        />
        <StatCard
          icon={CheckCircle2}
          label="Completed"
          value={stats.completedToday}
          color="emerald"
          isLoading={isLoading}
        />
        <StatCard
          icon={Clock}
          label="Mentions"
          value={stats.mentions}
          color="amber"
          isLoading={isLoading}
          highlight={stats.mentions > 0}
        />
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: number;
  color: "cyan" | "rose" | "emerald" | "amber" | "violet";
  isLoading?: boolean;
  highlight?: boolean;
}

function StatCard({ icon: Icon, label, value, color, isLoading, highlight }: StatCardProps) {
  const colors = {
    cyan: "from-cyan-500/10 to-cyan-500/5 text-cyan-700 dark:text-cyan-400",
    rose: "from-rose-500/10 to-rose-500/5 text-rose-600 dark:text-rose-400",
    emerald: "from-emerald-500/10 to-emerald-500/5 text-emerald-600 dark:text-emerald-400",
    amber: "from-amber-500/10 to-amber-500/5 text-amber-600 dark:text-amber-400",
    violet: "from-violet-500/10 to-violet-500/5 text-violet-600 dark:text-violet-400",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative p-3 rounded-xl bg-gradient-to-br",
        colors[color],
        "border border-border",
        highlight && "ring-1 ring-current"
      )}
    >
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4" />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      {isLoading ? (
        <div className="w-8 h-6 bg-muted rounded animate-pulse" />
      ) : (
        <span className="text-2xl font-bold text-foreground">{value}</span>
      )}
    </motion.div>
  );
}




