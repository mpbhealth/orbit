"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Bell, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import type { Notification } from "@/types/database.types";
import Link from "next/link";

export function NotificationBell() {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [hasNewNotification, setHasNewNotification] = useState(false);
  const newNotificationTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch notifications
  useEffect(() => {
    if (!user) return;

    const fetchNotifications = async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (data) {
        setNotifications(data);
        setUnreadCount(data.filter((n) => !n.read_at).length);
      }
    };

    fetchNotifications();

    // Subscribe to new notifications
    const channel = supabase
      .channel("notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setNotifications((prev) => [payload.new as Notification, ...prev].slice(0, 10));
          setUnreadCount((prev) => prev + 1);
          
          // Trigger pulse animation for new notification
          setHasNewNotification(true);
          if (newNotificationTimeoutRef.current) {
            clearTimeout(newNotificationTimeoutRef.current);
          }
          newNotificationTimeoutRef.current = setTimeout(() => {
            setHasNewNotification(false);
          }, 3000);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      if (newNotificationTimeoutRef.current) {
        clearTimeout(newNotificationTimeoutRef.current);
      }
    };
  }, [user, supabase]);

  const markAsRead = async (notificationId: string) => {
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId);

    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId ? { ...n, read_at: new Date().toISOString() } : n
      )
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  };

  const markAllAsRead = async () => {
    if (!user) return;

    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .is("read_at", null);

    setNotifications((prev) =>
      prev.map((n) => ({ ...n, read_at: n.read_at || new Date().toISOString() }))
    );
    setUnreadCount(0);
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

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          className={cn(
            "relative",
            hasNewNotification && "animate-pulse"
          )}
        >
          <Bell className={cn(
            "h-5 w-5 transition-all",
            hasNewNotification && "text-primary"
          )} />
          {unreadCount > 0 && (
            <span className={cn(
              "absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground transition-transform",
              hasNewNotification && "animate-bounce"
            )}>
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
          {/* New notification glow effect */}
          {hasNewNotification && (
            <span className="absolute inset-0 -z-10 rounded-md bg-primary/20 blur-md animate-pulse" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 max-w-[calc(100vw-1rem)] p-0" align="end">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-semibold">Notifications</h3>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={markAllAsRead}
            >
              Mark all read
            </Button>
          )}
        </div>
        <ScrollArea className="h-[300px]">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Bell className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">No notifications yet</p>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => {
                    if (!notification.read_at) {
                      markAsRead(notification.id);
                    }
                    setOpen(false);
                  }}
                  className={cn(
                    "w-full px-4 py-3 text-left hover:bg-muted/50 transition-colors",
                    !notification.read_at && "bg-primary/5"
                  )}
                >
                  <div className="flex items-start gap-3">
                    {!notification.read_at && (
                      <span className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />
                    )}
                    <div className={cn("flex-1", notification.read_at && "ml-5")}>
                      <p className="text-sm">{getNotificationText(notification)}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatRelativeTime(notification.created_at)}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
        <div className="border-t p-2">
          <Link href="/notifications">
            <Button variant="ghost" size="sm" className="w-full">
              View all notifications
            </Button>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

