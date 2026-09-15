"use client";

import { useState, useMemo } from "react";
import {
  LayoutDashboard,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Users,
  LayoutGrid,
  Activity,
  PieChart,
  BarChart3,
  Calendar,
  Target,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  format,
  isToday,
  isPast,
  isThisWeek,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  subDays,
} from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart as RechartsPie,
  Pie,
  Cell,
  AreaChart,
  Area,
} from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";
import { chartTick, chartTooltipStyle } from "@/components/charts/theme";

interface Board {
  id: string;
  name: string;
}

interface Item {
  id: string;
  name: string;
  assignee_id: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  board_id: string;
  group_id: string;
}

interface StatusCell {
  item_id: string;
  value: any;
  column: {
    id: string;
    type: string;
    config: any;
  };
}

interface Member {
  user_id: string;
  role: string;
  profile: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface DashboardContentProps {
  workspaceId: string;
  initialData: {
    boards: Board[];
    items: Item[];
    statusCells: StatusCell[];
    members: Member[];
    recentActivity: any[];
  };
}

const STATUS_COLORS: Record<string, string> = {
  done: "#10b981",
  completed: "#10b981",
  "in progress": "#f59e0b",
  "in-progress": "#f59e0b",
  working: "#f59e0b",
  review: "#8b5cf6",
  pending: "#6b7280",
  todo: "#6b7280",
  blocked: "#ef4444",
  stuck: "#ef4444",
};

export function DashboardContent({ workspaceId, initialData }: DashboardContentProps) {
  const { boards, items, statusCells, members, recentActivity } = initialData;

  // Create status map
  const statusMap = useMemo(() => {
    const map = new Map<string, string>();
    statusCells.forEach((cell) => {
      if (cell.value && typeof cell.value === "string") {
        map.set(cell.item_id, cell.value.toLowerCase());
      }
    });
    return map;
  }, [statusCells]);

  // Calculate metrics
  const metrics = useMemo(() => {
    const today = new Date();
    const lastWeek = subDays(today, 7);

    const total = items.length;
    let completed = 0;
    let inProgress = 0;
    let overdue = 0;
    let dueToday = 0;
    let createdThisWeek = 0;
    let completedThisWeek = 0;

    items.forEach((item) => {
      const status = statusMap.get(item.id) || "";
      const isCompleted = status.includes("done") || status.includes("complete");
      const isInProgress = status.includes("progress") || status.includes("working");

      if (isCompleted) {
        completed++;
        if (new Date(item.updated_at) >= lastWeek) {
          completedThisWeek++;
        }
      } else if (isInProgress) {
        inProgress++;
      }

      if (new Date(item.created_at) >= lastWeek) {
        createdThisWeek++;
      }

      if (item.due_date && !isCompleted) {
        const dueDate = new Date(item.due_date);
        if (isPast(dueDate) && !isToday(dueDate)) {
          overdue++;
        } else if (isToday(dueDate)) {
          dueToday++;
        }
      }
    });

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      inProgress,
      overdue,
      dueToday,
      createdThisWeek,
      completedThisWeek,
      completionRate,
    };
  }, [items, statusMap]);

  // Status distribution for pie chart
  const statusDistribution = useMemo(() => {
    const dist: Record<string, number> = {};
    items.forEach((item) => {
      const status = statusMap.get(item.id) || "no status";
      dist[status] = (dist[status] || 0) + 1;
    });

    return Object.entries(dist).map(([name, value]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      value,
      color: STATUS_COLORS[name] || "#6b7280",
    }));
  }, [items, statusMap]);

  // Items by board
  const itemsByBoard = useMemo(() => {
    const byBoard: Record<string, number> = {};
    items.forEach((item) => {
      byBoard[item.board_id] = (byBoard[item.board_id] || 0) + 1;
    });

    return boards.map((board) => ({
      name: board.name,
      items: byBoard[board.id] || 0,
    }));
  }, [items, boards]);

  // Workload by assignee
  const workloadByAssignee = useMemo(() => {
    const byAssignee: Record<string, { total: number; completed: number; overdue: number }> = {};

    items.forEach((item) => {
      if (!item.assignee_id) return;

      if (!byAssignee[item.assignee_id]) {
        byAssignee[item.assignee_id] = { total: 0, completed: 0, overdue: 0 };
      }

      byAssignee[item.assignee_id].total++;

      const status = statusMap.get(item.id) || "";
      if (status.includes("done") || status.includes("complete")) {
        byAssignee[item.assignee_id].completed++;
      }

      if (item.due_date && isPast(new Date(item.due_date)) && !status.includes("done")) {
        byAssignee[item.assignee_id].overdue++;
      }
    });

    return members
      .filter((m) => byAssignee[m.user_id])
      .map((member) => ({
        id: member.user_id,
        name: member.profile?.full_name || "Unknown",
        avatar: member.profile?.avatar_url,
        ...byAssignee[member.user_id],
      }))
      .sort((a, b) => b.total - a.total);
  }, [items, members, statusMap]);

  // Activity over time (last 7 days)
  const activityOverTime = useMemo(() => {
    const today = new Date();
    const days = eachDayOfInterval({
      start: subDays(today, 6),
      end: today,
    });

    return days.map((day) => {
      const dayStr = format(day, "yyyy-MM-dd");
      const created = items.filter(
        (i) => format(new Date(i.created_at), "yyyy-MM-dd") === dayStr
      ).length;
      const updated = items.filter(
        (i) => format(new Date(i.updated_at), "yyyy-MM-dd") === dayStr
      ).length;

      return {
        date: format(day, "EEE"),
        created,
        updated,
      };
    });
  }, [items]);

  const throughputByWeek = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 8 }, (_, index) => {
      const start = startOfWeek(subDays(today, (7 - index) * 7));
      const end = endOfWeek(start);
      return {
        week: format(start, "MM/dd"),
        count: items.filter((item) => {
          const created = new Date(item.created_at);
          return created >= start && created <= end;
        }).length,
      };
    });
  }, [items]);

  const agingBuckets = useMemo(() => {
    const now = Date.now();
    const buckets = { "0-7d": 0, "8-30d": 0, "31-90d": 0, "90d+": 0 };
    items.forEach((item) => {
      const days = Math.floor((now - new Date(item.created_at).getTime()) / 86_400_000);
      if (days <= 7) buckets["0-7d"] += 1;
      else if (days <= 30) buckets["8-30d"] += 1;
      else if (days <= 90) buckets["31-90d"] += 1;
      else buckets["90d+"] += 1;
    });
    return Object.entries(buckets).map(([bucket, count]) => ({ bucket, count }));
  }, [items]);

  return (
    <div className="flex-1 overflow-auto">
      {/* Header */}
      <div className="border-b bg-card/50 px-6 py-6">
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 rounded-xl bg-primary/10">
            <LayoutDashboard className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
        </div>
        <p className="text-muted-foreground">
          Overview of your workspace activity and performance
        </p>
      </div>

      <div className="p-6 space-y-6">
        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Items"
            value={metrics.total}
            icon={LayoutGrid}
            description={`${metrics.createdThisWeek} created this week`}
            trend={metrics.createdThisWeek > 0 ? "up" : "neutral"}
          />
          <StatCard
            title="Completed"
            value={metrics.completed}
            icon={CheckCircle2}
            description={`${metrics.completionRate}% completion rate`}
            trend="up"
            color="emerald"
          />
          <StatCard
            title="In Progress"
            value={metrics.inProgress}
            icon={Clock}
            description={`${metrics.dueToday} due today`}
            color="amber"
          />
          <StatCard
            title="Overdue"
            value={metrics.overdue}
            icon={AlertCircle}
            description="Need attention"
            trend={metrics.overdue > 0 ? "down" : "neutral"}
            color="red"
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Status Distribution */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <PieChart className="w-4 h-4" />
                Status Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SizedChart height={200}>
                <RechartsPie>
                  <Pie
                    data={statusDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {statusDistribution.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Legend />
                </RechartsPie>
              </SizedChart>
            </CardContent>
          </Card>

          {/* Activity Over Time */}
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Activity (Last 7 Days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SizedChart height={200}>
                <AreaChart data={activityOverTime}>
                  <XAxis dataKey="date" tick={chartTick} />
                  <YAxis tick={chartTick} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="created"
                    stackId="1"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.5}
                    name="Created"
                  />
                  <Area
                    type="monotone"
                    dataKey="updated"
                    stackId="2"
                    stroke="#0ea5e9"
                    fill="#0ea5e9"
                    fillOpacity={0.5}
                    name="Updated"
                  />
                </AreaChart>
              </SizedChart>
            </CardContent>
          </Card>
        </div>

        {/* Bottom Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Items by Board */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                Items by Board
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SizedChart height={250}>
                <BarChart data={itemsByBoard} layout="vertical">
                  <XAxis type="number" tick={chartTick} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    tick={chartTick}
                    width={100}
                  />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Bar dataKey="items" fill="#0ea5e9" radius={[0, 4, 4, 0]} />
                </BarChart>
              </SizedChart>
            </CardContent>
          </Card>

          {/* Team Workload */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-4 h-4" />
                Team Workload
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[250px] pr-4">
                <div className="space-y-4">
                  {workloadByAssignee.map((member) => (
                    <div key={member.id} className="space-y-2">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={member.avatar || undefined} />
                          <AvatarFallback>{member.name[0]}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-sm truncate">
                              {member.name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {member.completed}/{member.total}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <Progress
                              value={(member.completed / member.total) * 100}
                              className="h-1.5 flex-1"
                            />
                            {member.overdue > 0 && (
                              <Badge variant="destructive" className="h-5 text-[10px]">
                                {member.overdue} overdue
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {workloadByAssignee.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      No assigned items yet
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Throughput
              </CardTitle>
              <CardDescription>Items created per week</CardDescription>
            </CardHeader>
            <CardContent>
              <SizedChart height={220}>
                <BarChart data={throughputByWeek}>
                  <XAxis dataKey="week" tick={chartTick} />
                  <YAxis allowDecimals={false} tick={chartTick} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Bar dataKey="count" fill="#0ea5e9" radius={[4, 4, 0, 0]} name="Created" />
                </BarChart>
              </SizedChart>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Item Aging
              </CardTitle>
              <CardDescription>How long items have been open</CardDescription>
            </CardHeader>
            <CardContent>
              <SizedChart height={220}>
                <BarChart data={agingBuckets}>
                  <XAxis dataKey="bucket" tick={chartTick} />
                  <YAxis allowDecimals={false} tick={chartTick} />
                  <Tooltip contentStyle={chartTooltipStyle} />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Items" />
                </BarChart>
              </SizedChart>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ElementType;
  description: string;
  trend?: "up" | "down" | "neutral";
  color?: "default" | "emerald" | "amber" | "red";
}

function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  color = "default",
}: StatCardProps) {
  const colorClasses = {
    default: "bg-primary/10 text-primary",
    emerald: "bg-emerald-500/10 text-emerald-500",
    amber: "bg-amber-500/10 text-amber-500",
    red: "bg-red-500/10 text-red-500",
  };

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div className={cn("p-2 rounded-lg", colorClasses[color])}>
            <Icon className="w-5 h-5" />
          </div>
          {trend && trend !== "neutral" && (
            <div
              className={cn(
                "flex items-center gap-1 text-xs font-medium",
                trend === "up" ? "text-emerald-500" : "text-red-500"
              )}
            >
              {trend === "up" ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
            </div>
          )}
        </div>
        <div className="mt-3">
          <div className="text-2xl font-bold">{value}</div>
          <div className="text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground mt-1">{description}</div>
        </div>
      </CardContent>
    </Card>
  );
}

