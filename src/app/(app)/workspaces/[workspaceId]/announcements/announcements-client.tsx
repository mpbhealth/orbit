"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Megaphone,
  CheckCircle,
  Clock,
  AlertTriangle,
  AlertOctagon,
  PartyPopper,
  ExternalLink,
  Bell,
  Filter,
  Plus,
} from "lucide-react";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Header } from "@/components/layout/header";
import { CreateBroadcastDialog } from "@/components/broadcasts";
import { cn } from "@/lib/utils/cn";
import { useToast } from "@/lib/hooks/use-toast";
import { Broadcast, BroadcastPriority } from "@/types/station.types";
import { acknowledgeBroadcast } from "@/lib/actions/station";
import { formatDistanceToNow, differenceInHours, differenceInDays } from "date-fns";

interface AnnouncementsClientProps {
  workspaceId: string;
  broadcasts: Broadcast[];
  canCreate?: boolean;
}

const priorityConfig: Record<
  BroadcastPriority,
  { icon: React.ElementType; label: string; color: string; bgColor: string; borderColor: string }
> = {
  info: {
    icon: Megaphone,
    label: "Info",
    color: "text-cyan-700 dark:text-cyan-400",
    bgColor: "bg-cyan-500/10",
    borderColor: "border-cyan-500/30",
  },
  warning: {
    icon: AlertTriangle,
    label: "Warning",
    color: "text-amber-600 dark:text-amber-400",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/30",
  },
  critical: {
    icon: AlertOctagon,
    label: "Critical",
    color: "text-rose-600 dark:text-rose-400",
    bgColor: "bg-rose-500/10",
    borderColor: "border-rose-500/30",
  },
  celebration: {
    icon: PartyPopper,
    label: "Celebration",
    color: "text-violet-600 dark:text-violet-400",
    bgColor: "bg-violet-500/10",
    borderColor: "border-violet-500/30",
  },
};

function DeadlineCountdown({ deadline }: { deadline: string }) {
  const now = new Date();
  const deadlineDate = new Date(deadline);
  const hoursLeft = differenceInHours(deadlineDate, now);
  const daysLeft = differenceInDays(deadlineDate, now);
  const isPast = deadlineDate < now;

  if (isPast) {
    return (
      <span className="text-rose-600 dark:text-rose-400 font-medium">
        Deadline passed
      </span>
    );
  }

  if (hoursLeft < 24) {
    return (
      <span className="text-amber-600 dark:text-amber-400 font-medium">
        {hoursLeft} hours left
      </span>
    );
  }

  return (
    <span className="text-muted-foreground">
      {daysLeft} days left
    </span>
  );
}

export function AnnouncementsClient({
  workspaceId,
  broadcasts: initialBroadcasts,
  canCreate = false,
}: AnnouncementsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [broadcasts, setBroadcasts] = useState(initialBroadcasts);
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);

  // Filter broadcasts
  const filteredBroadcasts = broadcasts.filter((broadcast) => {
    const matchesPriority =
      priorityFilter === "all" || broadcast.priority === priorityFilter;

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "acknowledged" && broadcast.is_acknowledged) ||
      (statusFilter === "pending" && !broadcast.is_acknowledged);

    return matchesPriority && matchesStatus;
  });

  // Sort: unacknowledged first, then by priority, then by date
  const sortedBroadcasts = [...filteredBroadcasts].sort((a, b) => {
    // Unacknowledged first
    if (a.is_acknowledged !== b.is_acknowledged) {
      return a.is_acknowledged ? 1 : -1;
    }
    // Priority order: critical > warning > info > celebration
    const priorityOrder = { critical: 0, warning: 1, info: 2, celebration: 3 };
    if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    }
    // Most recent first
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const handleAcknowledge = useCallback(async (broadcastId: string) => {
    const result = await acknowledgeBroadcast(broadcastId);
    if (result.success) {
      setBroadcasts((prev) =>
        prev.map((b) =>
          b.id === broadcastId ? { ...b, is_acknowledged: true } : b
        )
      );
    }
  }, []);

  const handleCreated = useCallback(
    (broadcast: Broadcast) => {
      if (broadcast.status === "active") {
        setBroadcasts((prev) => [broadcast, ...prev]);
      }
      toast({
        title: broadcast.status === "draft" ? "Announcement scheduled" : "Announcement published",
        description: broadcast.title,
      });
      router.refresh();
    },
    [router, toast]
  );

  const unacknowledgedCount = broadcasts.filter(
    (b) => b.requires_acknowledgement && !b.is_acknowledged
  ).length;

  return (
    <div className="flex flex-col h-full">
      <Header title="Announcements" className="hidden lg:flex" />
      <LearnSpot id="announce.list" className="block flex-1 overflow-auto">
      <div className="flex-1 p-6 overflow-auto" data-tour="announcements-list">
        <div className="w-full space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                <Bell className="h-6 w-6" />
                Squadron Announcements
              </h2>
              <p className="text-muted-foreground">
                Important notices and updates from leadership
              </p>
            </div>
            <div className="flex items-center gap-3">
              {unacknowledgedCount > 0 && (
                <Badge variant="destructive" className="text-sm px-3 py-1">
                  {unacknowledgedCount} pending acknowledgement{unacknowledgedCount > 1 ? "s" : ""}
                </Badge>
              )}
              {canCreate && (
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  New announcement
                </Button>
              )}
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-4">
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-[150px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="warning">Warning</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="celebration">Celebration</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Announcements</SelectItem>
                <SelectItem value="pending">Pending Acknowledgement</SelectItem>
                <SelectItem value="acknowledged">Acknowledged</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Announcements List */}
          <div className="space-y-4">
            {sortedBroadcasts.length === 0 ? (
              <div className="text-center py-16 rounded-xl border border-dashed">
                <Bell className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-1">No announcements</h3>
                <p className="text-muted-foreground">
                  {broadcasts.length === 0
                    ? "There are no active announcements at this time"
                    : "No announcements match your filters"}
                </p>
                {canCreate && broadcasts.length === 0 && (
                  <Button className="mt-4" onClick={() => setCreateOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    New announcement
                  </Button>
                )}
              </div>
            ) : (
              sortedBroadcasts.map((broadcast) => {
                const priority = priorityConfig[broadcast.priority];
                const PriorityIcon = priority.icon;

                return (
                  <div
                    key={broadcast.id}
                    className={cn(
                      "rounded-xl border p-5 transition-all",
                      priority.bgColor,
                      priority.borderColor,
                      broadcast.is_acknowledged && "opacity-70"
                    )}
                  >
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div
                        className={cn(
                          "p-3 rounded-xl bg-muted border border-border"
                        )}
                      >
                        <PriorityIcon className={cn("h-6 w-6", priority.color)} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className={cn("text-lg font-semibold", priority.color)}>
                                {broadcast.title}
                              </h3>
                              {broadcast.is_acknowledged && (
                                <Badge variant="outline" className="text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Acknowledged
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-foreground whitespace-pre-wrap">
                              {broadcast.body}
                            </p>
                          </div>
                        </div>

                        {/* Meta & Actions */}
                        <div className="flex items-center justify-between mt-4">
                          <div className="flex items-center gap-4 text-sm text-muted-foreground">
                            <span>
                              {formatDistanceToNow(new Date(broadcast.created_at), {
                                addSuffix: true,
                              })}
                            </span>
                            {broadcast.acknowledgement_deadline && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                <DeadlineCountdown deadline={broadcast.acknowledgement_deadline} />
                              </span>
                            )}
                            {broadcast.expires_at && (
                              <span className="text-xs">
                                Expires{" "}
                                {formatDistanceToNow(new Date(broadcast.expires_at), {
                                  addSuffix: true,
                                })}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {broadcast.action_url && (
                              <a
                                href={broadcast.action_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Button variant="outline" size="sm">
                                  {broadcast.action_label || "Learn more"}
                                  <ExternalLink className="h-3 w-3 ml-2" />
                                </Button>
                              </a>
                            )}

                            {broadcast.requires_acknowledgement && !broadcast.is_acknowledged && (
                              <Button
                                size="sm"
                                onClick={() => handleAcknowledge(broadcast.id)}
                                className={cn(
                                  priority.color,
                                  "bg-muted hover:bg-muted border",
                                  priority.borderColor
                                )}
                              >
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Acknowledge
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
      </LearnSpot>
      {canCreate && (
        <CreateBroadcastDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          workspaceId={workspaceId}
          onSuccess={handleCreated}
        />
      )}
    </div>
  );
}

