"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AutomationCondition } from "@/lib/automations/types";
import type { BoardColumn } from "@/types/database.types";

export function ConditionBuilder({
  conditions,
  onChange,
  columns,
}: {
  conditions: AutomationCondition[];
  onChange: (conditions: AutomationCondition[]) => void;
  columns: BoardColumn[];
}) {
  const add = () => {
    onChange([
      ...conditions,
      { field: columns[0]?.id || "name", columnId: columns[0]?.id, operator: "equals", value: "" },
    ]);
  };

  return (
    <div className="space-y-2">
      {conditions.map((condition, index) => (
        <div key={index} className="flex items-center gap-2">
          <Select
            value={condition.columnId || condition.field || ""}
            onValueChange={(value) => {
              const next = [...conditions];
              next[index] = { ...condition, field: value, columnId: value };
              onChange(next);
            }}
          >
            <SelectTrigger className="h-8 w-36">
              <SelectValue placeholder="Field" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="assignee_id">Assignee</SelectItem>
              <SelectItem value="due_date">Due date</SelectItem>
              {columns.map((column) => (
                <SelectItem key={column.id} value={column.id}>
                  {column.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={condition.operator}
            onValueChange={(operator) => {
              const next = [...conditions];
              next[index] = { ...condition, operator: operator as AutomationCondition["operator"] };
              onChange(next);
            }}
          >
            <SelectTrigger className="h-8 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="equals">Equals</SelectItem>
              <SelectItem value="not_equals">Not equals</SelectItem>
              <SelectItem value="contains">Contains</SelectItem>
              <SelectItem value="is_empty">Is empty</SelectItem>
              <SelectItem value="is_not_empty">Is not empty</SelectItem>
            </SelectContent>
          </Select>
          {condition.operator !== "is_empty" &&
            condition.operator !== "is_not_empty" &&
            condition.operator !== "isEmpty" &&
            condition.operator !== "isNotEmpty" && (
              <Input
                className="h-8"
                value={String(condition.value ?? "")}
                onChange={(event) => {
                  const next = [...conditions];
                  next[index] = { ...condition, value: event.target.value };
                  onChange(next);
                }}
                placeholder="Value"
              />
            )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onChange(conditions.filter((_, i) => i !== index))}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add}>
        <Plus className="mr-1 h-4 w-4" />
        Add condition
      </Button>
    </div>
  );
}
