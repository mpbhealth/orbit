"use client";

import { useState } from "react";
import { Plus, X, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { FilterGroup, FilterCondition } from "@/lib/db/views";

interface FilterBuilderProps {
  columns: BoardColumn[];
  filters: FilterGroup[];
  onChange: (filters: FilterGroup[]) => void;
}

const OPERATORS: { value: FilterCondition["operator"]; label: string; types: string[] }[] = [
  { value: "equals", label: "Equals", types: ["text", "number", "status", "person", "checkbox"] },
  { value: "not_equals", label: "Does not equal", types: ["text", "number", "status", "person"] },
  { value: "contains", label: "Contains", types: ["text", "tags"] },
  { value: "not_contains", label: "Does not contain", types: ["text", "tags"] },
  { value: "gt", label: "Greater than", types: ["number", "date"] },
  { value: "gte", label: "Greater than or equal", types: ["number", "date"] },
  { value: "lt", label: "Less than", types: ["number", "date"] },
  { value: "lte", label: "Less than or equal", types: ["number", "date"] },
  { value: "isEmpty", label: "Is empty", types: ["text", "number", "status", "date", "person", "tags", "link"] },
  { value: "isNotEmpty", label: "Is not empty", types: ["text", "number", "status", "date", "person", "tags", "link"] },
];

export function FilterBuilder({ columns, filters, onChange }: FilterBuilderProps) {
  const [open, setOpen] = useState(false);

  const addGroup = () => {
    onChange([
      ...filters,
      { operator: "AND", conditions: [{ columnId: columns[0]?.id || "", operator: "equals", value: "" }] },
    ]);
  };

  const removeGroup = (groupIndex: number) => {
    onChange(filters.filter((_, i) => i !== groupIndex));
  };

  const updateGroupOperator = (groupIndex: number, operator: "AND" | "OR") => {
    const newFilters = [...filters];
    newFilters[groupIndex] = { ...newFilters[groupIndex], operator };
    onChange(newFilters);
  };

  const addCondition = (groupIndex: number) => {
    const newFilters = [...filters];
    newFilters[groupIndex].conditions.push({
      columnId: columns[0]?.id || "",
      operator: "equals",
      value: "",
    });
    onChange(newFilters);
  };

  const removeCondition = (groupIndex: number, conditionIndex: number) => {
    const newFilters = [...filters];
    newFilters[groupIndex].conditions = newFilters[groupIndex].conditions.filter(
      (_, i) => i !== conditionIndex
    );
    if (newFilters[groupIndex].conditions.length === 0) {
      onChange(filters.filter((_, i) => i !== groupIndex));
    } else {
      onChange(newFilters);
    }
  };

  const updateCondition = (
    groupIndex: number,
    conditionIndex: number,
    updates: Partial<FilterCondition>
  ) => {
    const newFilters = [...filters];
    newFilters[groupIndex].conditions[conditionIndex] = {
      ...newFilters[groupIndex].conditions[conditionIndex],
      ...updates,
    };
    onChange(newFilters);
  };

  const getAvailableOperators = (columnType: string) => {
    return OPERATORS.filter((op) => op.types.includes(columnType));
  };

  const activeFiltersCount = filters.reduce((acc, group) => acc + group.conditions.length, 0);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Filter className="h-4 w-4" />
          Filter
          {activeFiltersCount > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
              {activeFiltersCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[500px] p-4" align="start">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-medium">Filters</h4>
            {filters.length > 0 && (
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

          {filters.length === 0 ? (
            <div className="text-sm text-muted-foreground py-4 text-center">
              No filters applied. Click &quot;Add filter group&quot; to start filtering.
            </div>
          ) : (
            <div className="space-y-4">
              {filters.map((group, groupIndex) => (
                <div key={groupIndex} className="border rounded-lg p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <Select
                      value={group.operator}
                      onValueChange={(v) => updateGroupOperator(groupIndex, v as "AND" | "OR")}
                    >
                      <SelectTrigger className="w-24 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AND">AND</SelectItem>
                        <SelectItem value="OR">OR</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => removeGroup(groupIndex)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  {group.conditions.map((condition, conditionIndex) => {
                    const column = columns.find((c) => c.id === condition.columnId);
                    const availableOps = getAvailableOperators(column?.type || "text");

                    return (
                      <div key={conditionIndex} className="flex items-center gap-2">
                        <Select
                          value={condition.columnId}
                          onValueChange={(v) =>
                            updateCondition(groupIndex, conditionIndex, { columnId: v })
                          }
                        >
                          <SelectTrigger className="w-32 h-8">
                            <SelectValue placeholder="Column" />
                          </SelectTrigger>
                          <SelectContent>
                            {columns.map((col) => (
                              <SelectItem key={col.id} value={col.id}>
                                {col.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <Select
                          value={condition.operator}
                          onValueChange={(v) =>
                            updateCondition(groupIndex, conditionIndex, {
                              operator: v as FilterCondition["operator"],
                            })
                          }
                        >
                          <SelectTrigger className="w-40 h-8">
                            <SelectValue placeholder="Operator" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableOps.map((op) => (
                              <SelectItem key={op.value} value={op.value}>
                                {op.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {!["isEmpty", "isNotEmpty"].includes(condition.operator) && (
                          <Input
                            value={String(condition.value || "")}
                            onChange={(e) =>
                              updateCondition(groupIndex, conditionIndex, {
                                value: e.target.value,
                              })
                            }
                            placeholder="Value"
                            className="flex-1 h-8"
                          />
                        )}

                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0"
                          onClick={() => removeCondition(groupIndex, conditionIndex)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => addCondition(groupIndex)}
                    className="text-muted-foreground"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add condition
                  </Button>
                </div>
              ))}
            </div>
          )}

          <Separator />

          <Button variant="outline" size="sm" onClick={addGroup} className="w-full">
            <Plus className="h-4 w-4 mr-2" />
            Add filter group
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

