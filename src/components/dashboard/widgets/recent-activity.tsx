"use client";

import { useState, useEffect } from "react";
import { Loader2, Plus, Pencil, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getRecentActivityAction } from "@/lib/actions/dashboards";
import { formatDate } from "@/lib/utils/dates";

interface RecentActivityWidgetProps {
  workspaceId: string;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  created: <Plus className="h-3 w-3" />,
  updated: <Pencil className="h-3 w-3" />,
  deleted: <Trash2 className="h-3 w-3" />,
};

const ACTION_COLORS: Record<string, string> = {
  created: "bg-green-500",
  updated: "bg-blue-500",
  deleted: "bg-red-500",
};

export function RecentActivityWidget({ workspaceId }: RecentActivityWidgetProps) {
  const [activities, setActivities] = useState<Array<{
    id: string;
    action: string;
    entityType: string;
    actorName: string;
    createdAt: string;
  }>>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      const result = await getRecentActivityAction(workspaceId, 10);
      setActivities(result);
      setIsLoading(false);
    };

    fetchData();
  }, [workspaceId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground">
        No recent activity
      </div>
    );
  }

  return (
    <ScrollArea className="h-64">
      <div className="space-y-3">
        {activities.map((activity) => (
          <div key={activity.id} className="flex items-start gap-3">
            <div className="relative">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="text-xs">
                  {activity.actorName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div
                className={`absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full flex items-center justify-center text-white ${
                  ACTION_COLORS[activity.action] || "bg-gray-500"
                }`}
              >
                {ACTION_ICONS[activity.action]}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm">
                <span className="font-medium">{activity.actorName}</span>
                {" "}
                <span className="text-muted-foreground">{activity.action}</span>
                {" "}
                <span className="text-muted-foreground">a {activity.entityType}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDate(activity.createdAt)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

