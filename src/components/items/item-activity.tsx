"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/shared/loading";
import { formatRelativeTime } from "@/lib/utils/dates";
import type { ActivityLog, Profile } from "@/types/database.types";

interface ActivityLogWithActor extends ActivityLog {
  actor: Profile;
}

interface ItemActivityProps {
  activity: ActivityLogWithActor[];
  isLoading: boolean;
}

export function ItemActivity({ activity, isLoading }: ItemActivityProps) {
  const getActivityDescription = (log: ActivityLogWithActor): string => {
    const actorName = log.actor?.full_name || "Someone";
    
    switch (log.entity_type) {
      case "item":
        switch (log.action) {
          case "created":
            return `${actorName} created this item`;
          case "updated":
            return `${actorName} updated the item`;
          case "deleted":
            return `${actorName} deleted the item`;
        }
        break;
      case "cell":
        return `${actorName} updated a field`;
      case "comment":
        switch (log.action) {
          case "created":
            return `${actorName} added a comment`;
          case "deleted":
            return `${actorName} deleted a comment`;
        }
        break;
      case "attachment":
        switch (log.action) {
          case "created":
            return `${actorName} added an attachment`;
          case "deleted":
            return `${actorName} removed an attachment`;
        }
        break;
    }
    
    return `${actorName} made a change`;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activity.length === 0) {
    return (
      <p className="text-center text-muted-foreground py-8">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ScrollArea className="h-full -mx-4 px-4">
      <div className="space-y-4">
        {activity.map((log) => (
          <div key={log.id} className="flex gap-3">
            <Avatar className="h-8 w-8 shrink-0">
              <AvatarImage src={log.actor?.avatar_url || undefined} />
              <AvatarFallback className="text-xs">
                {log.actor?.full_name?.slice(0, 2).toUpperCase() || "?"}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm">{getActivityDescription(log)}</p>
              <p className="text-xs text-muted-foreground">
                {formatRelativeTime(log.created_at)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

