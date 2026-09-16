"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { boardDisplayPath, type BoardDisplay } from "@/lib/views/config";
import { useBoardView } from "./board-view-context";
import { SaveViewDialog } from "@/components/views/save-view-dialog";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { FeatureTip } from "@/components/learn/FeatureTip";

const DISPLAY_TABS: Array<{ display: BoardDisplay | "forms"; label: string }> = [
  { display: "table", label: "Table" },
  { display: "kanban", label: "Kanban" },
  { display: "calendar", label: "Calendar" },
  { display: "timeline", label: "Timeline" },
  { display: "chart", label: "Chart" },
  { display: "workload", label: "Workload" },
  { display: "forms", label: "Form" },
];

export function BoardViewTabs() {
  const { workspaceId, boardId, display, views, currentView, config, setCurrentView, refreshViews } =
    useBoardView();
  const [saveOpen, setSaveOpen] = useState(false);

  const boardBase = `/workspaces/${workspaceId}/boards/${boardId}`;

  return (
    <div
      className="flex items-end gap-1 overflow-x-auto scrollbar-hide snap-x snap-mandatory touch-pan-x border-b bg-card px-3 sm:px-4"
      data-testid="board-view-tabs"
    >
      <LearnSpot id="boards.views" className="flex min-w-0 items-end">
        <FeatureTip tipId="boards.views">
          <div data-tour="board-views" className="flex items-end">
            {DISPLAY_TABS.map((tab) => {
              const href =
                tab.display === "forms"
                  ? `${boardBase}/forms`
                  : boardDisplayPath(workspaceId, boardId, tab.display);
              const active =
                tab.display === "forms"
                  ? false
                  : display === tab.display && !currentView;
              return (
                <Link
                  key={tab.display}
                  href={href}
                  className={cn(
                    "relative shrink-0 snap-start px-3 py-2 text-sm",
                    active
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                  {active && (
                    <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
            {views.map((view) => {
              const active = currentView?.id === view.id;
              return (
                <button
                  key={view.id}
                  type="button"
                  onClick={() => setCurrentView(view)}
                  className={cn(
                    "relative shrink-0 snap-start px-3 py-2 text-sm",
                    active
                      ? "font-medium text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {view.name}
                  {active && (
                    <span aria-hidden className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSaveOpen(true)}
              className="relative shrink-0 snap-start px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <span className="inline-flex items-center gap-1">
                <Plus className="h-3.5 w-3.5" />
                Add view
              </span>
            </button>
          </div>
        </FeatureTip>
      </LearnSpot>

      <SaveViewDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        boardId={boardId}
        config={config}
        existingView={null}
        onSaved={() => {
          setSaveOpen(false);
          refreshViews();
        }}
      />
    </div>
  );
}
