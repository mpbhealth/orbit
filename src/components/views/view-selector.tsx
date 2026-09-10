"use client";

import { useState } from "react";
import { Eye, Plus, ChevronDown, Lock, Users, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { SaveViewDialog } from "./save-view-dialog";
import { deleteViewAction } from "@/lib/actions/views";
import type { BoardView } from "@/types/database.types";
import type { ViewConfig } from "@/lib/views/config";

interface ViewSelectorProps {
  views: BoardView[];
  currentView: BoardView | null;
  currentConfig: ViewConfig;
  onViewChange: (view: BoardView | null) => void;
  onViewSaved: () => void;
  boardId: string;
}

export function ViewSelector({
  views,
  currentView,
  currentConfig,
  onViewChange,
  onViewSaved,
  boardId,
}: ViewSelectorProps) {
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [editingView, setEditingView] = useState<BoardView | null>(null);

  const hasActiveFilters =
    currentConfig.filters.length > 0 ||
    currentConfig.sorts.length > 0 ||
    currentConfig.hiddenColumns.length > 0 ||
    Boolean(currentConfig.search?.trim()) ||
    Boolean(currentConfig.personFilter) ||
    Boolean(currentConfig.groupByColumnId);

  const handleDelete = async (viewId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const confirmed = window.confirm("Are you sure you want to delete this view?");
    if (confirmed) {
      await deleteViewAction(viewId);
      if (currentView?.id === viewId) {
        onViewChange(null);
      }
      onViewSaved();
    }
  };

  const handleEdit = (view: BoardView, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingView(view);
    setSaveDialogOpen(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="h-8 gap-2">
            <Eye className="h-4 w-4" />
            {currentView ? currentView.name : "All Items"}
            {hasActiveFilters && !currentView && (
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                Modified
              </Badge>
            )}
            <ChevronDown className="h-3 w-3 opacity-50" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuItem onClick={() => onViewChange(null)}>
            <Eye className="h-4 w-4 mr-2" />
            All Items
            {!currentView && (
              <span className="ml-auto text-xs text-muted-foreground">Active</span>
            )}
          </DropdownMenuItem>

          {views.length > 0 && <DropdownMenuSeparator />}

          {views.map((view) => (
            <DropdownMenuItem
              key={view.id}
              onClick={() => onViewChange(view)}
              className="group"
            >
              <div className="flex items-center flex-1 gap-2">
                {view.visibility === "private" ? (
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="flex-1 truncate">{view.name}</span>
                {currentView?.id === view.id && (
                  <span className="text-xs text-muted-foreground">Active</span>
                )}
              </div>
              <div className="hidden group-hover:flex items-center gap-1 ml-2">
                <button
                  onClick={(e) => handleEdit(view, e)}
                  className="p-1 hover:bg-muted rounded"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  onClick={(e) => handleDelete(view.id, e)}
                  className="p-1 hover:bg-destructive/10 text-destructive rounded"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </DropdownMenuItem>
          ))}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={() => {
              setEditingView(null);
              setSaveDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4 mr-2" />
            Save Current View
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <SaveViewDialog
        open={saveDialogOpen}
        onOpenChange={setSaveDialogOpen}
        boardId={boardId}
        config={currentConfig}
        existingView={editingView}
        onSaved={() => {
          setSaveDialogOpen(false);
          setEditingView(null);
          onViewSaved();
        }}
      />
    </>
  );
}

