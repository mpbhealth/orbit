"use client";

import { useState } from "react";
import { MoreHorizontal, Trash2, Pencil, SlidersHorizontal, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { updateColumn, deleteColumn } from "@/lib/actions/boards";
import { isOptionColumnType } from "@/lib/columns";
import { ColumnSettingsDialog } from "./column-settings-dialog";
import { ColumnResizeHandle } from "./column-resize-handle";
import { cn } from "@/lib/utils/cn";
import type { BoardColumn } from "@/types/database.types";

function canCustomizeColumn(type: BoardColumn["type"]): boolean {
  return (
    isOptionColumnType(type) ||
    type === "number" ||
    type === "rating" ||
    type === "long_text" ||
    type === "person" ||
    type === "file" ||
    type === "formula" ||
    type === "mirror"
  );
}

interface ColumnHeaderProps {
  column: BoardColumn;
  canManage: boolean;
  width: number;
  pinned?: boolean;
  stickyLeft?: number;
  onWidthChange: (width: number) => void;
  onWidthCommit: (width: number) => void;
  onTogglePin?: () => void;
  onDragStart?: () => void;
  onDrop?: () => void;
}

export function ColumnHeader({
  column,
  canManage,
  width,
  pinned,
  stickyLeft,
  onWidthChange,
  onWidthCommit,
  onTogglePin,
  onDragStart,
  onDrop,
}: ColumnHeaderProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [name, setName] = useState(column.name);
  const canCustomize = canCustomizeColumn(column.type);

  const handleSave = async () => {
    if (name.trim() && name.trim() !== column.name) {
      await updateColumn(column.id, { name: name.trim() });
    }
    setIsEditing(false);
  };

  return (
    <div
      className={cn(
        "relative shrink-0 px-3 py-2 text-xs font-medium text-muted-foreground border-r flex items-center justify-between group",
        (column.type === "status" ||
          column.type === "person" ||
          column.type === "date" ||
          column.type === "dropdown" ||
          column.type === "checkbox") &&
          "justify-center text-center",
        pinned && "sticky z-10 bg-card"
      )}
      style={{ width, ...(pinned && stickyLeft != null ? { left: stickyLeft } : {}) }}
      draggable={canManage}
      onDragStart={(event) => {
        const target = event.target as HTMLElement;
        if (target.closest("[role='separator']") || target.closest("button")) {
          event.preventDefault();
          return;
        }
        onDragStart?.();
      }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      {isEditing && canManage ? (
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={handleSave}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSave();
            if (e.key === "Escape") {
              setName(column.name);
              setIsEditing(false);
            }
          }}
          autoFocus
          className="h-6 text-xs"
        />
      ) : (
        <>
          <span className="truncate">{column.name}</span>
          {canManage && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <MoreHorizontal className="h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setIsEditing(true)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Rename
                </DropdownMenuItem>
                {onTogglePin && (
                  <DropdownMenuItem onClick={onTogglePin}>
                    <Pin className="mr-2 h-4 w-4" />
                    {pinned ? "Unpin" : "Pin"}
                  </DropdownMenuItem>
                )}
                {canCustomize && (
                  <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                    <SlidersHorizontal className="mr-2 h-4 w-4" />
                    Customize
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => deleteColumn(column.id)}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      )}
      {canCustomize && (
        <ColumnSettingsDialog
          column={column}
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
        />
      )}
      <ColumnResizeHandle width={width} onResize={onWidthChange} onResizeEnd={onWidthCommit} />
    </div>
  );
}
