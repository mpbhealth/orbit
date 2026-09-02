"use client";

import { useState } from "react";
import { MoreHorizontal, Trash2, Pencil, SlidersHorizontal } from "lucide-react";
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
import { getColumnTypeDefinition, isOptionColumnType } from "@/lib/columns";
import { getColumnTypeIcon } from "./column-type-icon";
import { ColumnSettingsDialog } from "./column-settings-dialog";
import type { BoardColumn } from "@/types/database.types";

interface ColumnHeaderProps {
  column: BoardColumn;
  canManage: boolean;
}

export function ColumnHeader({ column, canManage }: ColumnHeaderProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [name, setName] = useState(column.name);

  const definition = getColumnTypeDefinition(column.type);
  const Icon = getColumnTypeIcon(definition?.icon ?? "text");
  const canCustomize = isOptionColumnType(column.type);

  const handleSave = async () => {
    if (name.trim() && name.trim() !== column.name) {
      await updateColumn(column.id, { name: name.trim() });
    }
    setIsEditing(false);
  };

  const handleDelete = async () => {
    await deleteColumn(column.id);
  };

  return (
    <div className="w-40 shrink-0 px-3 py-2 font-medium text-sm border-r flex items-center justify-between group">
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
          className="h-6 text-sm"
        />
      ) : (
        <>
          <div className="flex items-center gap-2 truncate">
            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
            <span className="truncate">{column.name}</span>
          </div>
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
                {canCustomize && (
                  <DropdownMenuItem onClick={() => setSettingsOpen(true)}>
                    <SlidersHorizontal className="mr-2 h-4 w-4" />
                    Customize
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleDelete} className="text-destructive">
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
    </div>
  );
}
