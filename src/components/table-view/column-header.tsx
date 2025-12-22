"use client";

import { useState } from "react";
import {
  Type,
  Hash,
  CheckSquare,
  Calendar,
  User,
  Tag,
  Link,
  ListFilter,
  MoreHorizontal,
  Trash2,
  Pencil,
} from "lucide-react";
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
import { cn } from "@/lib/utils/cn";
import type { BoardColumn } from "@/types/database.types";

const columnTypeIcons: Record<string, React.ElementType> = {
  text: Type,
  number: Hash,
  status: ListFilter,
  date: Calendar,
  person: User,
  checkbox: CheckSquare,
  tags: Tag,
  link: Link,
};

interface ColumnHeaderProps {
  column: BoardColumn;
  canManage: boolean;
}

export function ColumnHeader({ column, canManage }: ColumnHeaderProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(column.name);

  const Icon = columnTypeIcons[column.type] || Type;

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
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleDelete}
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
    </div>
  );
}

