"use client";

import { Pie, PieChart, Cell, Legend, Tooltip, BarChart, Bar, XAxis, YAxis } from "recharts";
import { SizedChart } from "@/components/charts/sized-chart";
import { chartTick, chartTooltipStyle } from "@/components/charts/theme";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BoardDataTable } from "@/components/table-view/board-data-table";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { CalendarView } from "@/components/calendar/calendar-view";
import { TimelineView } from "@/components/timeline/timeline-view";
import { canEditItems } from "@/lib/utils/permissions";
import { cn } from "@/lib/utils/cn";
import {
  assigneeCountsFromItems,
  statusCountsFromItems,
  workloadFromItems,
} from "@/lib/views/apply";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { useBoardView } from "./board-view-context";
import type { BoardWithGroups } from "@/types/app.types";
import type { Profile, WorkspaceMembership } from "@/types/database.types";

const CHART_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#6b7280"];

interface TableSurfaceProps {
  board: BoardWithGroups;
  members: Profile[];
  workspaceRole: WorkspaceMembership["role"];
}

export function TableSurface({ board, members, workspaceRole }: TableSurfaceProps) {
  const { visibleItems, visibleColumns } = useBoardView();
  return (
    <div className="h-full min-h-0">
      <BoardDataTable
        board={board}
        items={visibleItems}
        members={members}
        workspaceRole={workspaceRole}
        displayColumns={visibleColumns}
      />
    </div>
  );
}

export function KanbanSurface({
  board,
  members,
  workspaceRole,
}: TableSurfaceProps) {
  const { visibleItems, columns, config, setConfig } = useBoardView();
  const laneColumns = columns.filter(
    (column) => column.type === "status" || column.type === "dropdown"
  );
  const statusColumn =
    laneColumns.find((column) => column.id === config.kanbanColumnId) ?? laneColumns[0];

  if (!statusColumn) {
    return (
      <LearnSpot id="boards.kanban" className="block h-full">
      <div className="flex items-center justify-center h-full p-6">
        <div className="text-center">
          <h2 className="text-lg font-semibold mb-2">No Status Column</h2>
          <p className="text-muted-foreground">
            Add a status or dropdown column to your board to use the Kanban view.
          </p>
        </div>
      </div>
      </LearnSpot>
    );
  }

  return (
    <LearnSpot id="boards.kanban" className="block h-full">
    <div className="h-full overflow-hidden p-6 flex flex-col gap-3">
      {laneColumns.length > 1 && (
        <select
          className="h-8 w-56 rounded-md border bg-card px-2 text-sm text-foreground"
          value={statusColumn.id}
          onChange={(event) => setConfig({ ...config, kanbanColumnId: event.target.value })}
        >
          {laneColumns.map((column) => (
            <option key={column.id} value={column.id}>
              {column.name}
            </option>
          ))}
        </select>
      )}
      <div className="min-h-0 flex-1">
        <KanbanBoard
          board={board}
          items={visibleItems}
          members={members}
          statusColumn={statusColumn}
          workspaceRole={workspaceRole}
        />
      </div>
    </div>
    </LearnSpot>
  );
}

export function CalendarSurface({ boardId }: { boardId: string }) {
  const { visibleItems, workspaceRole } = useBoardView();
  return (
    <LearnSpot id="boards.calendar-view" className="block h-full">
    <div className="h-full overflow-hidden p-6">
      <CalendarView
        items={visibleItems}
        boardId={boardId}
        canEdit={canEditItems(workspaceRole ?? "viewer")}
      />
    </div>
    </LearnSpot>
  );
}

export function TimelineSurface({
  board,
  members,
  workspaceRole,
}: TableSurfaceProps) {
  const { visibleItems } = useBoardView();
  return (
    <LearnSpot id="boards.timeline-view" className="block h-full">
    <TimelineView
      board={board}
      items={visibleItems}
      members={members}
      canEdit={canEditItems(workspaceRole)}
    />
    </LearnSpot>
  );
}

export function ChartSurface({ members }: { members: Profile[] }) {
  const { visibleItems, columns } = useBoardView();
  const statusData = statusCountsFromItems(visibleItems, columns).map((row, index) => ({
    name: row.status,
    value: row.count,
    color: row.color || CHART_COLORS[index % CHART_COLORS.length],
  }));
  const assigneeData = assigneeCountsFromItems(visibleItems, members);

  if (visibleItems.length === 0) {
    return (
      <LearnSpot id="boards.chart-view" className="block h-full">
      <div className="flex items-center justify-center h-full text-muted-foreground">
        No items match this view.
      </div>
      </LearnSpot>
    );
  }

  return (
    <LearnSpot id="boards.chart-view" className="block h-full">
    <div className="h-full overflow-auto p-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Items by status</h2>
          <SizedChart height={260}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={90}
                paddingAngle={2}
                dataKey="value"
              >
                {statusData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={chartTooltipStyle} />
              <Legend />
            </PieChart>
          </SizedChart>
        </section>
        <section className="rounded-xl border bg-card p-4">
          <h2 className="text-sm font-medium mb-4">Items by assignee</h2>
          <SizedChart height={260}>
            <BarChart data={assigneeData} layout="vertical" margin={{ left: 80 }}>
              <XAxis type="number" allowDecimals={false} tick={chartTick} />
              <YAxis type="category" dataKey="assignee" width={75} tick={chartTick} />
              <Tooltip contentStyle={chartTooltipStyle} />
              <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
            </BarChart>
          </SizedChart>
        </section>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        Counts match the {visibleItems.length} items in the current saved or filtered view.
      </p>
    </div>
    </LearnSpot>
  );
}

export function WorkloadSurface({ members }: { members: Profile[] }) {
  const { visibleItems } = useBoardView();
  const rows = workloadFromItems(visibleItems, members);
  const maxItems = Math.max(...rows.map((row) => row.itemCount), 1);

  if (members.length === 0) {
    return (
      <LearnSpot id="boards.workload-view" className="block h-full">
      <div className="flex items-center justify-center h-full text-muted-foreground">
        No workspace members to show.
      </div>
      </LearnSpot>
    );
  }

  return (
    <LearnSpot id="boards.workload-view" className="block h-full">
    <div className="h-full overflow-auto p-6">
      <section className="rounded-xl border bg-card p-4 max-w-2xl">
        <h2 className="text-sm font-medium mb-4">Team workload</h2>
        <ScrollArea className="h-[420px] pr-2">
          <div className="space-y-4">
            {rows.map((row) => (
              <div key={row.id} className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="h-7 w-7">
                      <AvatarImage src={row.avatarUrl || undefined} />
                      <AvatarFallback className="text-[10px]">
                        {row.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm font-medium truncate">{row.name}</span>
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0">
                    {row.itemCount} items
                    {row.estimatedMinutes > 0 ? ` · ${Math.round(row.estimatedMinutes / 60)}h est.` : ""}
                    {row.overdueCount > 0 ? (
                      <span className="text-destructive"> · {row.overdueCount} overdue</span>
                    ) : null}
                  </div>
                </div>
                <Progress
                  value={(row.itemCount / maxItems) * 100}
                  className={cn("h-2", row.overdueCount > 0 && "[&>div]:bg-destructive")}
                />
              </div>
            ))}
          </div>
        </ScrollArea>
        <p className="mt-4 text-xs text-muted-foreground">
          Based on {visibleItems.length} items in the current view. Unassigned items are omitted.
        </p>
      </section>
    </div>
    </LearnSpot>
  );
}
