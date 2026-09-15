"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Bell,
  Check,
  Trash2,
  ExternalLink,
  Megaphone,
  AlertTriangle,
  AlertOctagon,
  PartyPopper,
  Clock,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { Notification } from "@/types/database.types";
import type { Broadcast, BroadcastPriority } from "@/types/station.types";
import { formatDistanceToNow, differenceInHours } from "date-fns";
import { boardPath, workspacePath } from "@/lib/nav";

const priorityConfig: Record<
  BroadcastPriority,
  { icon: React.ElementType; color: string; bgColor: string }
> = {
  info: { icon: Megaphone, color: "text-cyan-700 dark:text-cyan-400", bgColor: "bg-cyan-500/10" },
  warning: { icon: AlertTriangle, color: "text-amber-700 dark:text-amber-400", bgColor: "bg-amber-500/10" },
  critical: { icon: AlertOctagon, color: "text-rose-700 dark:text-rose-400", bgColor: "bg-rose-500/10" },
  celebration: { icon: PartyPopper, color: "text-violet-700 dark:text-violet-400", bgColor: "bg-violet-500/10" },
};

export function NotificationInbox() {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const params = useParams();
  const workspaceId = params?.workspaceId as string | undefined;

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("notifications");

  useEffect(() => {
    if (!user) return;

    const fetchData = async () => {
      // Fetch notifications
      const { data: notificationData } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (notificationData) {
        setNotifications(notificationData);
      }

      // Fetch broadcasts if we have a workspace
      if (workspaceId) {
        const now = new Date().toISOString();
        const { data: broadcastData } = await supabase
          .from("broadcasts")
          .select("*")
          .eq("workspace_id", workspaceId)
          .eq("status", "active")
          .or(`publish_at.is.null,publish_at.lte.${now}`)
          .or(`expires_at.is.null,expires_at.gte.${now}`)
          .order("priority", { ascending: false })
          .order("created_at", { ascending: false });

        if (broadcastData) {
          // Check acknowledgements
          // Note: broadcast_acknowledgements table may not be in generated types
          const { data: acks } = await (supabase as any)
            .from("broadcast_acknowledgements")
            .select("broadcast_id")
            .eq("user_id", user.id)
            .in("broadcast_id", broadcastData.map((b: any) => b.id));

          const ackedIds = new Set(acks?.map((a: any) => a.broadcast_id) || []);

          setBroadcasts(
            broadcastData.map((b) => ({
              ...b,
              is_acknowledged: ackedIds.has(b.id),
            })) as Broadcast[]
          );
        }
      }

      setIsLoading(false);
    };

    fetchData();
  }, [user, supabase, workspaceId]);

  const markAsRead = async (notificationId: string) => {
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId);

    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId
          ? { ...n, read_at: new Date().toISOString() }
          : n
      )
    );
  };

  const markAllAsRead = async () => {
    if (!user) return;

    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);

    setNotifications((prev) =>
      prev.map((n) => ({
        ...n,
        read_at: n.read_at || new Date().toISOString(),
      }))
    );
  };

  const deleteNotification = async (notificationId: string) => {
    await supabase.from("notifications").delete().eq("id", notificationId);
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
  };

  const acknowledgeBroadcast = useCallback(
    async (broadcastId: string) => {
      if (!user) return;

      // Note: acknowledge_broadcast function may not be in generated types
      await (supabase as any).rpc("acknowledge_broadcast", {
        p_broadcast_id: broadcastId,
        p_user_id: user.id,
      });

      setBroadcasts((prev) =>
        prev.map((b) =>
          b.id === broadcastId ? { ...b, is_acknowledged: true } : b
        )
      );
    },
    [supabase, user]
  );

  const getNotificationText = (notification: Notification): string => {
    const payload = notification.payload as Record<string, unknown>;

    switch (notification.type) {
      case "mention":
        return `${payload.mentionedByName} mentioned you in "${payload.itemName}"`;
      case "assignment":
        return `${payload.assignedByName} assigned you to "${payload.itemName}"`;
      case "status_change":
        return `"${payload.itemName}" moved from ${payload.oldStatus} to ${payload.newStatus}`;
      case "due_soon":
        return `"${payload.itemName}" is due soon`;
      case "comment":
        return `${payload.commentByName} commented on "${payload.itemName}"`;
      default:
        return "New notification";
    }
  };

  const getNotificationLink = (notification: Notification): string | null => {
    const payload = notification.payload as Record<string, unknown>;
    if (payload.boardId && payload.itemId) {
      return boardPath(notification.workspace_id, String(payload.boardId));
    }
    return null;
  };

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const pendingAckCount = broadcasts.filter(
    (b) => b.requires_acknowledgement && !b.is_acknowledged
  ).length;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Loading notifications...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Notifications
        </CardTitle>
      </CardHeader>
      <Separator />
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full justify-start rounded-none border-b h-auto p-0 bg-transparent">
          <TabsTrigger
            value="notifications"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent py-3 px-4"
          >
            Updates
            {unreadCount > 0 && (
              <Badge variant="secondary" className="ml-2">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="announcements"
            className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent py-3 px-4"
          >
            Announcements
            {pendingAckCount > 0 && (
              <Badge variant="destructive" className="ml-2">
                {pendingAckCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="mt-0">
          {unreadCount > 0 && (
            <div className="p-2 border-b">
              <Button variant="ghost" size="sm" onClick={markAllAsRead} className="w-full">
                <Check className="mr-2 h-4 w-4" />
                Mark all as read
              </Button>
            </div>
          )}
          <CardContent className="p-0">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Bell className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-1">No notifications</h3>
                <p className="text-sm text-muted-foreground">
                  You&apos;re all caught up! Notifications will appear here when you have updates.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="divide-y">
                  {notifications.map((notification) => {
                    const link = getNotificationLink(notification);

                    return (
                      <div
                        key={notification.id}
                        className={cn(
                          "flex items-start gap-4 p-4 hover:bg-muted/50 transition-colors",
                          !notification.read_at && "bg-primary/5"
                        )}
                      >
                        {!notification.read_at && (
                          <span className="mt-2 h-2 w-2 rounded-full bg-primary shrink-0" />
                        )}
                        <div
                          className={cn(
                            "flex-1 min-w-0",
                            notification.read_at && "ml-6"
                          )}
                        >
                          <p className="text-sm">{getNotificationText(notification)}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {formatRelativeTime(notification.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {link && (
                            <Link href={link}>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </Link>
                          )}
                          {!notification.read_at && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => markAsRead(notification.id)}
                            >
                              <Check className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => deleteNotification(notification.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </TabsContent>

        {/* Announcements Tab */}
        <TabsContent value="announcements" className="mt-0">
          <CardContent className="p-0">
            {broadcasts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Megaphone className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-semibold mb-1">No announcements</h3>
                <p className="text-sm text-muted-foreground">
                  There are no active announcements at this time.
                </p>
              </div>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="divide-y">
                  {broadcasts.map((broadcast) => {
                    const priority = priorityConfig[broadcast.priority];
                    const PriorityIcon = priority.icon;
                    const hasDeadline = broadcast.acknowledgement_deadline;
                    const deadlineDate = hasDeadline
                      ? new Date(broadcast.acknowledgement_deadline!)
                      : null;
                    const hoursLeft = deadlineDate
                      ? differenceInHours(deadlineDate, new Date())
                      : null;
                    const isUrgent = hoursLeft !== null && hoursLeft < 24 && hoursLeft > 0;

                    return (
                      <div
                        key={broadcast.id}
                        className={cn(
                          "p-4 hover:bg-muted/50 transition-colors",
                          !broadcast.is_acknowledged && broadcast.requires_acknowledgement && "bg-primary/5"
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <div className={cn("p-2 rounded-lg", priority.bgColor)}>
                            <PriorityIcon className={cn("h-4 w-4", priority.color)} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className={cn("font-medium text-sm", priority.color)}>
                                {broadcast.title}
                              </h4>
                              {broadcast.is_acknowledged && (
                                <Badge variant="outline" className="text-xs text-emerald-400 border-emerald-500/30">
                                  <Check className="h-3 w-3 mr-1" />
                                  Done
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {broadcast.body}
                            </p>
                            <div className="flex items-center gap-3 mt-2">
                              <span className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(broadcast.created_at), {
                                  addSuffix: true,
                                })}
                              </span>
                              {isUrgent && (
                                <span className="text-xs text-amber-400 flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {hoursLeft}h left
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {broadcast.action_url && (
                              <a
                                href={broadcast.action_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <ExternalLink className="h-4 w-4" />
                                </Button>
                              </a>
                            )}
                            {broadcast.requires_acknowledgement && !broadcast.is_acknowledged && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => acknowledgeBroadcast(broadcast.id)}
                                className={cn("text-xs", priority.color)}
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Ack
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {workspaceId && (
                  <div className="p-3 border-t">
                    <Link href={workspacePath(String(workspaceId), "announcements")}>
                      <Button variant="ghost" className="w-full justify-between">
                        View all announcements
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                )}
              </ScrollArea>
            )}
          </CardContent>
        </TabsContent>
      </Tabs>
    </Card>
  );
}
