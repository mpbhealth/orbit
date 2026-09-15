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
import { LearnSpot } from "@/components/learn/LearnSpot";
import { Separator } from "@/components/ui/separator";
import type { BoardColumn, Profile } from "@/types/database.types";
import type { FilterGroup, FilterCondition } from "@/lib/views/config";
import { filterOperatorsForType, isColumnType, isOptionColumnType } from "@/lib/columns";
import type { ColumnOption } from "@/lib/columns";
import { useUser } from "@/providers/supabase-provider";
import { startOfWeek, endOfWeek, format } from "date-fns";

interface FilterBuilderProps {
  columns: BoardColumn[];
  filters: FilterGroup[];
  onChange: (filters: FilterGroup[]) => void;
  members?: Profile[];
}

const OPERATOR_LABELS: Record<FilterCondition["operator"], string> = {
  equals: "Equals",
  not_equals: "Does not equal",
  contains: "Contains",
  not_contains: "Does not contain",
  gt: "Greater than",
  gte: "Greater than or equal",
  lt: "Less than",
  lte: "Less than or equal",
  isEmpty: "Is empty",
  isNotEmpty: "Is not empty",
};

function columnOptions(column?: BoardColumn): ColumnOption[] {
  if (!column || typeof column.config !== "object" || column.config === null || Array.isArray(column.config)) {
    return [];
  }
  const options = (column.config as { options?: ColumnOption[] }).options;
  return Array.isArray(options) ? options : [];
}

export function FilterBuilder({
  columns,
  filters,
  onChange,
  members = [],
}: FilterBuilderProps) {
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
    const operators = isColumnType(columnType)
      ? filterOperatorsForType(columnType)
      : filterOperatorsForType("text");
    return operators.map((value) => ({ value, label: OPERATOR_LABELS[value] }));
  };

  const activeFiltersCount = filters.reduce((acc, group) => acc + group.conditions.length, 0);

  return (
    <LearnSpot id="boards.filter">
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 gap-2" data-tour="board-filters">
          <Filter className="h-4 w-4" />
          Filter
          {activeFiltersCount > 0 && (
            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
              {activeFiltersCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[520px] p-4" align="start">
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
                          onValueChange={(v) => {
                            const nextColumn = columns.find((entry) => entry.id === v);
                            const operators = getAvailableOperators(nextColumn?.type || "text");
                            updateCondition(groupIndex, conditionIndex, {
                              columnId: v,
                              operator: operators[0]?.value || "equals",
                              value: "",
                            });
                          }}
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
                          <FilterValueInput
                            column={column}
                            members={members}
                            value={condition.value}
                            onChange={(value) =>
                              updateCondition(groupIndex, conditionIndex, { value })
                            }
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
    </LearnSpot>
  );
}

function FilterValueInput({
  column,
  members,
  value,
  onChange,
}: {
  column?: BoardColumn;
  members: Profile[];
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const type = column && isColumnType(column.type) ? column.type : "text";

  if (type === "status" || type === "dropdown" || (column && isOptionColumnType(type) && type !== "tags")) {
    const options = columnOptions(column);
    return (
      <Select
        value={typeof value === "string" && value ? value : undefined}
        onValueChange={onChange}
      >
        <SelectTrigger className="flex-1 h-8">
          <SelectValue placeholder="Select" />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (type === "checkbox") {
    const selected =
      value === true || value === "true"
        ? "true"
        : value === false || value === "false"
          ? "false"
          : undefined;
    return (
      <Select value={selected} onValueChange={(next) => onChange(next === "true")}>
        <SelectTrigger className="flex-1 h-8">
          <SelectValue placeholder="Select" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="true">Checked</SelectItem>
          <SelectItem value="false">Unchecked</SelectItem>
        </SelectContent>
      </Select>
    );
  }

  if (type === "person") {
    return <PersonFilterValue members={members} value={value} onChange={onChange} />;
  }

  if (type === "date" || type === "timeline") {
    return <DateFilterValue value={value} onChange={onChange} />;
  }

  if (type === "number" || type === "rating") {
    return (
      <Input
        type="number"
        value={value === "" || value == null ? "" : String(value)}
        onChange={(e) =>
          onChange(e.target.value === "" ? "" : Number(e.target.value))
        }
        placeholder="Value"
        className="flex-1 h-8"
      />
    );
  }

  return (
    <Input
      value={String(value || "")}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Value"
      className="flex-1 h-8"
    />
  );
}

function PersonFilterValue({
  members,
  value,
  onChange,
}: {
  members: Profile[];
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const { user } = useUser();
  return (
    <Select
      value={typeof value === "string" && value ? value : undefined}
      onValueChange={onChange}
    >
      <SelectTrigger className="flex-1 h-8">
        <SelectValue placeholder="Person" />
      </SelectTrigger>
      <SelectContent>
        {user && <SelectItem value={user.id}>Me</SelectItem>}
        {members.map((member) => (
          <SelectItem key={member.id} value={member.id}>
            {member.full_name || "Unknown"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DateFilterValue({
  value,
  onChange,
}: {
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const applyPreset = (preset: string) => {
    const now = new Date();
    if (preset === "this_week") {
      onChange(format(startOfWeek(now), "yyyy-MM-dd"));
      return;
    }
    if (preset === "week_end") {
      onChange(format(endOfWeek(now), "yyyy-MM-dd"));
    }
  };

  return (
    <div className="flex flex-1 items-center gap-1">
      <Select onValueChange={applyPreset}>
        <SelectTrigger className="h-8 w-[110px]">
          <SelectValue placeholder="Preset" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="this_week">This week</SelectItem>
          <SelectItem value="week_end">Week end</SelectItem>
        </SelectContent>
      </Select>
      <Input
        type="date"
        value={String(value || "")}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 flex-1"
      />
    </div>
  );
}
