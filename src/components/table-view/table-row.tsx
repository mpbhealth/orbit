"use client";

import { useState } from "react";
import { MoreHorizontal, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InlineCell } from "./inline-cell";
import { updateItem, deleteItem } from "@/lib/actions/items";
import { cn } from "@/lib/utils/cn";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, Profile } from "@/types/database.types";

interface TableRowProps {
  item: ItemWithCells;
  columns: BoardColumn[];
  members: Profile[];
  canEdit: boolean;
  onItemClick?: (itemId: string) => void;
}

export function TableRow({
  item,
  columns,
  members,
  canEdit,
  onItemClick,
}: TableRowProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [name, setName] = useState(item.name);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleNameSave = async () => {
    if (name.trim() !== item.name) {
      await updateItem(item.id, { name: name.trim() });
    }
    setIsEditingName(false);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    await deleteItem(item.id);
  };

  return (
    <div
      className={cn(
        "flex group border-t hover:bg-muted/30 transition-colors",
        isDeleting && "opacity-50 pointer-events-none"
      )}
    >
      {/* Row actions */}
      <div className="w-12 shrink-0 flex items-center justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onClick={() => onItemClick?.(item.id)}>
              <ExternalLink className="mr-2 h-4 w-4" />
              Open
            </DropdownMenuItem>
            {canEdit && (
              <DropdownMenuItem
                onClick={handleDelete}
                className="text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Item name */}
      <div
        className="w-80 shrink-0 px-4 py-2 border-r cursor-pointer"
        onClick={() => canEdit && setIsEditingName(true)}
      >
        {isEditingName && canEdit ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={handleNameSave}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleNameSave();
              if (e.key === "Escape") {
                setName(item.name);
                setIsEditingName(false);
              }
            }}
            autoFocus
            className="h-7 px-2"
          />
        ) : (
          <span
            className={cn(
              "text-sm",
              canEdit && "hover:text-primary cursor-text"
            )}
          >
            {item.name}
          </span>
        )}
      </div>

      {/* Cell values */}
      {columns.map((column) => (
        <InlineCell
          key={column.id}
          item={item}
          column={column}
          members={members}
          canEdit={canEdit}
        />
      ))}

      {/* Placeholder for add column button */}
      {canEdit && <div className="w-12 shrink-0 border-l" />}
    </div>
  );
}

