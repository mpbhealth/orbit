"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Sparkles, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Users,
  ArrowRight,
  Zap,
  TrendingUp,
  MessageSquare,
  Calendar,
  Target,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { 
  MissionBriefingData, 
  BriefingConfig,
  BriefingTaskItem,
  BriefingRiskItem,
} from "@/types/station.types";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";

interface MissionBriefingProps {
  data: MissionBriefingData | null;
  config: BriefingConfig;
  lastUpdated: string | null;
}

export function MissionBriefing({ data, config, lastUpdated }: MissionBriefingProps) {
  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  if (!data) {
    return (
      <div className="orbit-panel p-6">
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-4">
            <Sparkles className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">
            Generating your briefing...
          </h3>
          <p className="text-sm text-muted-foreground max-w-md">
            Your AI-powered mission briefing will analyze your tasks, mentions, and deadlines.
          </p>
        </div>
      </div>
    );
  }

  const StatCard = ({ 
    icon: Icon, 
    label, 
    value, 
    color,
    trend,
    onClick,
  }: {
    icon: React.ElementType;
    label: string;
    value: number | string;
    color: "cyan" | "amber" | "rose" | "emerald" | "violet";
    trend?: "up" | "down";
    onClick?: () => void;
  }) => {
    const colorStyles = {
      cyan: "bg-cyan-500/20 border-cyan-400/40 text-cyan-700 dark:text-cyan-400",
      amber: "bg-amber-500/20 border-amber-400/40 text-amber-700 dark:text-amber-400",
      rose: "bg-rose-500/20 border-rose-400/40 text-rose-700 dark:text-rose-400",
      emerald: "bg-emerald-500/20 border-emerald-400/40 text-emerald-700 dark:text-emerald-400",
      violet: "bg-violet-500/20 border-violet-400/40 text-violet-700 dark:text-violet-400",
    };

    return (
      <motion.button
        whileHover={{ scale: 1.02, y: -2 }}
        whileTap={{ scale: 0.98 }}
        onClick={onClick}
        className={cn(
          "relative flex flex-col items-start p-4 rounded-xl border bg-card transition-all",
          colorStyles[color],
          "hover:shadow-lg hover:shadow-current/10"
        )}
      >
        <div className="flex items-center justify-between w-full mb-2">
          <Icon className="w-5 h-5" />
          {trend && (
            <TrendingUp className={cn(
              "w-4 h-4",
              trend === "up" ? "text-emerald-500 dark:text-emerald-400" : "text-rose-500 dark:text-rose-400 rotate-180"
            )} />
          )}
        </div>
        <span className="text-2xl font-bold text-foreground">{value}</span>
        <span className="text-xs font-medium text-foreground/75 mt-1">{label}</span>
      </motion.button>
    );
  };

  return (
    <div className="space-y-4">
      {/* AI Summary */}
      {config.aiSummaryEnabled && data.summary && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="orbit-panel p-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-medium text-primary">AI Briefing</span>
                {lastUpdated && (
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(lastUpdated), { addSuffix: true })}
                  </span>
                )}
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {data.summary}
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={AlertTriangle}
          label="Overdue"
          value={data.tasks.overdue}
          color={data.tasks.overdue > 0 ? "rose" : "emerald"}
          onClick={() => setExpandedSection(expandedSection === "overdue" ? null : "overdue")}
        />
        <StatCard
          icon={Target}
          label="Due Today"
          value={data.tasks.dueToday}
          color={data.tasks.dueToday > 3 ? "amber" : "cyan"}
          onClick={() => setExpandedSection(expandedSection === "today" ? null : "today")}
        />
        <StatCard
          icon={CheckCircle}
          label="Approvals"
          value={data.approvals.count}
          color="violet"
          onClick={() => setExpandedSection(expandedSection === "approvals" ? null : "approvals")}
        />
        <StatCard
          icon={MessageSquare}
          label="Mentions"
          value={data.mentions.unread}
          color="amber"
        />
      </div>

      {/* Expandable Sections */}
      <AnimatePresence>
        {expandedSection && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="orbit-panel p-4"
          >
            {expandedSection === "overdue" && (
              <TaskList 
                title="Overdue Tasks" 
                tasks={data.tasks.items.filter(t => 
                  t.due_date && new Date(t.due_date) < new Date()
                )} 
                emptyMessage="No overdue tasks! 🎉"
              />
            )}
            {expandedSection === "today" && (
              <TaskList 
                title="Due Today" 
                tasks={data.tasks.items.filter(t => {
                  if (!t.due_date) return false;
                  const dueDate = new Date(t.due_date);
                  const today = new Date();
                  return dueDate.toDateString() === today.toDateString();
                })} 
                emptyMessage="Nothing due today!"
              />
            )}
            {expandedSection === "approvals" && (
              <div>
                <h4 className="text-sm font-semibold text-foreground mb-3">Pending Approvals</h4>
                {data.approvals.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No pending approvals</p>
                ) : (
                  <div className="space-y-2">
                    {data.approvals.items.map(item => (
                      <div 
                        key={item.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted border border-border"
                      >
                        <div>
                          <p className="text-sm font-medium text-foreground">{item.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Requested by {item.requested_by}
                          </p>
                        </div>
                        <Button size="sm" variant="outline" className="h-7 text-xs">
                          Review
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Risk Radar */}
      {config.showRisks && data.risks.count > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="orbit-panel border-rose-500/20 p-4"
        >
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h4 className="text-sm font-semibold text-rose-500 dark:text-rose-400">Risk Radar</h4>
            <span className="text-xs text-muted-foreground ml-auto">
              {data.risks.count} issue{data.risks.count !== 1 ? "s" : ""} detected
            </span>
          </div>
          <div className="space-y-2">
            {data.risks.items.slice(0, 3).map(risk => (
              <RiskItem key={risk.id} risk={risk} />
            ))}
          </div>
        </motion.div>
      )}

      {/* Waiting On You */}
      {config.showWaitingOn && data.waitingOn.count > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="orbit-panel border-amber-500/20 p-4"
        >
          <div className="flex items-center gap-2 mb-3">
            <Users className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            <h4 className="text-sm font-semibold text-amber-500 dark:text-amber-400">Waiting On You</h4>
            <span className="text-xs text-muted-foreground ml-auto">
              {data.waitingOn.count} people
            </span>
          </div>
          <div className="space-y-2">
            {data.waitingOn.items.slice(0, 3).map(item => (
              <div 
                key={item.id}
                className="flex items-center justify-between p-2 rounded-lg bg-muted"
              >
                <div>
                  <p className="text-sm text-foreground">{item.waiting_for}</p>
                  <p className="text-xs text-muted-foreground">{item.name}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(item.since), { addSuffix: true })}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}

function TaskList({ 
  title, 
  tasks, 
  emptyMessage 
}: { 
  title: string; 
  tasks: BriefingTaskItem[]; 
  emptyMessage: string;
}) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-foreground mb-3">{title}</h4>
      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <div className="space-y-2">
          {tasks.slice(0, 5).map(task => (
            <div 
              key={task.id}
              className="flex items-center justify-between p-3 rounded-lg bg-muted border border-border hover:border-foreground/20 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  task.status === "done" ? "bg-emerald-500 dark:bg-emerald-400" :
                  task.status === "in_progress" ? "bg-primary" :
                  "bg-muted-foreground"
                )} />
                <div>
                  <p className="text-sm font-medium text-foreground">{task.name}</p>
                  <p className="text-xs text-muted-foreground">{task.board_name}</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RiskItem({ risk }: { risk: BriefingRiskItem }) {
  const severityStyles = {
    high: "border-rose-500/30 bg-rose-500/5",
    medium: "border-amber-500/30 bg-amber-500/5",
    low: "border-border bg-muted/30",
  };

  const severityIcon = {
    high: "🔴",
    medium: "🟡",
    low: "⚪",
  };

  return (
    <div className={cn(
      "flex items-start gap-3 p-3 rounded-lg border",
      severityStyles[risk.severity]
    )}>
      <span className="text-sm">{severityIcon[risk.severity]}</span>
      <div className="flex-1">
        <p className="text-sm font-medium text-foreground">{risk.name}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{risk.reason}</p>
      </div>
    </div>
  );
}

