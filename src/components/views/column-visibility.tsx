"use client";

import { useState } from "react";
import { Columns, Eye, EyeOff, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { BoardColumn } from "@/types/database.types";

interface ColumnVisibilityProps {
  columns: BoardColumn[];
  hiddenColumns: string[];
  columnOrder: string[];
  onHiddenChange: (hiddenColumns: string[]) => void;
  onOrderChange: (columnOrder: string[]) => void;
}

export function ColumnVisibility({
  columns,
  hiddenColumns,
  columnOrder,
  onHiddenChange,
  onOrderChange,
}: ColumnVisibilityProps) {
  const [open, setOpen] = useState(false);

  // Sort columns by their order (if specified)
  const orderedColumns = [...columns].sort((a, b) => {
    const aIndex = columnOrder.indexOf(a.id);
    const bIndex = columnOrder.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return a.position - b.position;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });

  const toggleColumn = (columnId: string) => {
    if (hiddenColumns.includes(columnId)) {
      onHiddenChange(hiddenColumns.filter((id) => id !== columnId));
    } else {
      onHiddenChange([...hiddenColumns, columnId]);
    }
  };

  const showAll = () => {
    onHiddenChange([]);
  };

  const hideAll = () => {
    onHiddenChange(columns.map((c) => c.id));
  };

  const moveColumn = (columnId: string, direction: "up" | "down") => {
    const currentOrder = columnOrder.length > 0
      ? columnOrder
      : columns.map((c) => c.id);
    
    const currentIndex = currentOrder.indexOf(columnId);
    if (currentIndex === -1) return;
    
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= currentOrder.length) return;

    const newOrder = [...currentOrder];
    [newOrder[currentIndex], newOrder[targetIndex]] = [newOrder[targetIndex], newOrder[currentIndex]];
    onOrderChange(newOrder);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Columns className="h-4 w-4" />
          Columns
          {hiddenColumns.length > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
              {columns.length - hiddenColumns.length}/{columns.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-4" align="start">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Columns</h4>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={showAll}
                className="text-xs px-2 h-7"
              >
                <Eye className="h-3 w-3 mr-1" />
                All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={hideAll}
                className="text-xs px-2 h-7"
              >
                <EyeOff className="h-3 w-3 mr-1" />
                None
              </Button>
            </div>
          </div>

          <Separator />

          <div className="space-y-1">
            {orderedColumns.map((column, index) => (
              <div
                key={column.id}
                className="flex items-center gap-2 py-1.5 px-1 rounded hover:bg-muted group"
              >
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveColumn(column.id, "up")}
                    disabled={index === 0}
                    className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-muted-foreground/10 rounded disabled:opacity-30"
                  >
                    <GripVertical className="h-3 w-3" />
                  </button>
                </div>
                <Checkbox
                  id={column.id}
                  checked={!hiddenColumns.includes(column.id)}
                  onCheckedChange={() => toggleColumn(column.id)}
                />
                <label
                  htmlFor={column.id}
                  className="flex-1 text-sm cursor-pointer truncate"
                >
                  {column.name}
                </label>
                <span className="text-xs text-muted-foreground capitalize">
                  {column.type}
                </span>
              </div>
            ))}
          </div>

          {columnOrder.length > 0 && (
            <>
              <Separator />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onOrderChange([])}
                className="w-full text-muted-foreground"
              >
                Reset order
              </Button>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

