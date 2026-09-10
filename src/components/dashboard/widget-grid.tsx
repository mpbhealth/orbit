"use client";

import { useState } from "react";
import { Plus, MoreVertical, Trash2, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusChart } from "./widgets/status-chart";
import { AssigneeChart } from "./widgets/assignee-chart";
import { OverdueCard } from "./widgets/overdue-card";
import { RecentActivityWidget } from "./widgets/recent-activity";
import { TimeLoggedCard } from "./widgets/time-logged-card";
import { WorkloadChart } from "./widgets/workload-chart";
import { ThroughputChart } from "./widgets/throughput-chart";
import { AgingChart } from "./widgets/aging-chart";
import { AddWidgetDialog } from "./add-widget-dialog";
import { deleteWidgetAction, updateWidgetAction } from "@/lib/actions/dashboards";
import { cn } from "@/lib/utils/cn";
import type { DashboardWidget, Board } from "@/types/database.types";

interface WidgetGridProps {
  widgets: DashboardWidget[];
  dashboardId: string;
  workspaceId: string;
  boards: Board[];
  canManage: boolean;
  onRefresh: () => void;
}

const WIDGET_TITLES: Record<string, string> = {
  items_by_status: "Items by Status",
  items_by_assignee: "Items by Assignee",
  overdue_count: "Overdue Items",
  throughput: "Throughput",
  aging: "Item Aging",
  recent_activity: "Recent Activity",
  time_logged: "Time Logged",
  team_workload: "Team Workload",
};

export function WidgetGrid({
  widgets,
  dashboardId,
  workspaceId,
  boards,
  canManage,
  onRefresh,
}: WidgetGridProps) {
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const handleDelete = async (widgetId: string) => {
    const confirmed = window.confirm("Are you sure you want to remove this widget?");
    if (confirmed) {
      await deleteWidgetAction(widgetId);
      onRefresh();
    }
  };

  const getWidgetSizeClass = (size: string) => {
    switch (size) {
      case "small":
        return "col-span-1";
      case "large":
        return "col-span-2 lg:col-span-3";
      default:
        return "col-span-1 lg:col-span-2";
    }
  };

  const renderWidgetContent = (widget: DashboardWidget) => {
    const config = widget.config as { boardId?: string };
    const boardId = config.boardId;

    switch (widget.type) {
      case "items_by_status":
        return <StatusChart workspaceId={workspaceId} boardId={boardId} />;
      case "items_by_assignee":
        return <AssigneeChart workspaceId={workspaceId} boardId={boardId} />;
      case "overdue_count":
        return <OverdueCard workspaceId={workspaceId} boardId={boardId} />;
      case "recent_activity":
        return <RecentActivityWidget workspaceId={workspaceId} />;
      case "time_logged":
        return <TimeLoggedCard workspaceId={workspaceId} boardId={boardId} />;
      case "team_workload":
        return <WorkloadChart workspaceId={workspaceId} boardId={boardId} />;
      case "throughput":
        return <ThroughputChart workspaceId={workspaceId} boardId={boardId} />;
      case "aging":
        return <AgingChart workspaceId={workspaceId} boardId={boardId} />;
      default:
        return (
          <div className="text-center py-8 text-muted-foreground">
            Widget type &quot;{widget.type}&quot; coming soon
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
        {widgets.map((widget) => (
          <Card key={widget.id} className={cn("group", getWidgetSizeClass(widget.size))}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">
                  {WIDGET_TITLES[widget.type] || widget.type}
                </CardTitle>
                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 opacity-0 group-hover:opacity-100"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <Settings className="h-4 w-4 mr-2" />
                          Filter board
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          <DropdownMenuLabel>Board filter</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => {
                              void updateWidgetAction(widget.id, {}).then(onRefresh);
                            }}
                          >
                            All boards
                          </DropdownMenuItem>
                          {boards.map((board) => (
                            <DropdownMenuItem
                              key={board.id}
                              onClick={() => {
                                void updateWidgetAction(widget.id, {
                                  boardId: board.id,
                                }).then(onRefresh);
                              }}
                            >
                              {board.name}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuItem
                        onClick={() => handleDelete(widget.id)}
                        className="text-destructive focus:text-destructive"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {renderWidgetContent(widget)}
            </CardContent>
          </Card>
        ))}

        {/* Add Widget Card */}
        {canManage && (
          <Card
            className="border-dashed cursor-pointer hover:bg-muted/50 transition-colors flex items-center justify-center min-h-[200px]"
            onClick={() => setAddDialogOpen(true)}
          >
            <div className="text-center text-muted-foreground">
              <Plus className="h-8 w-8 mx-auto mb-2" />
              <p className="text-sm font-medium">Add Widget</p>
            </div>
          </Card>
        )}
      </div>

      <AddWidgetDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        dashboardId={dashboardId}
        boards={boards}
        onAdded={onRefresh}
      />
    </div>
  );
}

