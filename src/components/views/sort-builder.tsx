"use client";

import { useState } from "react";
import { ArrowUpDown, Plus, X, ArrowUp, ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { BoardColumn } from "@/types/database.types";
import type { SortConfig } from "@/lib/views/config";

interface SortBuilderProps {
  columns: BoardColumn[];
  sorts: SortConfig[];
  onChange: (sorts: SortConfig[]) => void;
}

export function SortBuilder({ columns, sorts, onChange }: SortBuilderProps) {
  const [open, setOpen] = useState(false);

  const addSort = () => {
    // Find first column not already in sorts
    const usedColumnIds = new Set(sorts.map((s) => s.columnId));
    const availableColumn = columns.find((c) => !usedColumnIds.has(c.id));
    
    if (availableColumn) {
      onChange([...sorts, { columnId: availableColumn.id, direction: "asc" }]);
    }
  };

  const removeSort = (index: number) => {
    onChange(sorts.filter((_, i) => i !== index));
  };

  const updateSort = (index: number, updates: Partial<SortConfig>) => {
    const newSorts = [...sorts];
    newSorts[index] = { ...newSorts[index], ...updates };
    onChange(newSorts);
  };

  const moveSort = (index: number, direction: "up" | "down") => {
    const newSorts = [...sorts];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newSorts.length) return;
    
    [newSorts[index], newSorts[targetIndex]] = [newSorts[targetIndex], newSorts[index]];
    onChange(newSorts);
  };

  const toggleDirection = (index: number) => {
    updateSort(index, { direction: sorts[index].direction === "asc" ? "desc" : "asc" });
  };

  const usedColumnIds = new Set(sorts.map((s) => s.columnId));
  const availableColumns = columns.filter((c) => !usedColumnIds.has(c.id));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-2">
          <ArrowUpDown className="h-4 w-4" />
          Sort
          {sorts.length > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
              {sorts.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-4" align="start">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Sort by</h4>
            {sorts.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange([])}
                className="text-muted-foreground"
              >
                Clear all
              </Button>
            )}
          </div>

          {sorts.length === 0 ? (
            <div className="text-sm text-muted-foreground py-4 text-center">
              No sorting applied. Click &quot;Add sort&quot; to sort items.
            </div>
          ) : (
            <div className="space-y-2">
              {sorts.map((sort, index) => {
                const column = columns.find((c) => c.id === sort.columnId);
                
                return (
                  <div key={index} className="flex items-center gap-2">
                    <div className="flex flex-col gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={() => moveSort(index, "up")}
                        disabled={index === 0}
                      >
                        <ArrowUp className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={() => moveSort(index, "down")}
                        disabled={index === sorts.length - 1}
                      >
                        <ArrowDown className="h-3 w-3" />
                      </Button>
                    </div>

                    <Select
                      value={sort.columnId}
                      onValueChange={(v) => updateSort(index, { columnId: v })}
                    >
                      <SelectTrigger className="flex-1 h-9">
                        <SelectValue placeholder="Column" />
                      </SelectTrigger>
                      <SelectContent>
                        {column && (
                          <SelectItem value={column.id}>{column.name}</SelectItem>
                        )}
                        {availableColumns.map((col) => (
                          <SelectItem key={col.id} value={col.id}>
                            {col.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Button
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 shrink-0"
                      onClick={() => toggleDirection(index)}
                    >
                      {sort.direction === "asc" ? (
                        <ArrowUp className="h-4 w-4" />
                      ) : (
                        <ArrowDown className="h-4 w-4" />
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0"
                      onClick={() => removeSort(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}

          <Separator />

          <Button
            variant="outline"
            size="sm"
            onClick={addSort}
            disabled={availableColumns.length === 0}
            className="w-full"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add sort
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

