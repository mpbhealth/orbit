"use client";

import { useState, useEffect } from "react";
import { Bell, Check, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import Link from "next/link";
import type { Notification } from "@/types/database.types";

export function NotificationInbox() {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (data) {
        setNotifications(data);
      }
      setIsLoading(false);
    };

    fetchNotifications();
  }, [user, supabase]);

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
      return `/workspaces/${notification.workspace_id}/boards/${payload.boardId}`;
    }
    return null;
  };

  const unreadCount = notifications.filter((n) => !n.read_at).length;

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
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Notifications
          {unreadCount > 0 && (
            <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
              {unreadCount} unread
            </span>
          )}
        </CardTitle>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={markAllAsRead}>
            <Check className="mr-2 h-4 w-4" />
            Mark all read
          </Button>
        )}
      </CardHeader>
      <Separator />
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
          <ScrollArea className="h-[600px]">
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
    </Card>
  );
}

