"use client";

import { Palette, Plus, Trash2 } from "lucide-react";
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
import type { ColorRule } from "@/lib/views/config";
import type { BoardColumn } from "@/types/database.types";

const COLORS = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];

export function ColorRules({
  columns,
  rules,
  onChange,
}: {
  columns: BoardColumn[];
  rules: ColorRule[];
  onChange: (rules: ColorRule[]) => void;
}) {
  const usable = columns.filter(
    (column) => column.type === "status" || column.type === "dropdown" || column.type === "number"
  );

  const addRule = () => {
    const column = usable[0];
    if (!column) return;
    onChange([
      ...rules,
      { columnId: column.id, operator: "equals", value: "", color: COLORS[0] },
    ]);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5"
          disabled={usable.length === 0}
        >
          <Palette className="h-4 w-4" />
          Color
          {rules.length > 0 ? ` (${rules.length})` : ""}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 space-y-3 p-3" align="start">
        <p className="text-xs text-muted-foreground">
          Tint rows when a status or number matches.
        </p>
        {rules.map((rule, index) => (
          <div key={`${rule.columnId}-${index}`} className="space-y-2 rounded-md border p-2">
            <Select
              value={rule.columnId}
              onValueChange={(columnId) => {
                const next = [...rules];
                next[index] = { ...rule, columnId };
                onChange(next);
              }}
            >
              <SelectTrigger className="h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {usable.map((column) => (
                  <SelectItem key={column.id} value={column.id}>
                    {column.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Select
                value={rule.operator}
                onValueChange={(operator) => {
                  const next = [...rules];
                  next[index] = { ...rule, operator: operator as ColorRule["operator"] };
                  onChange(next);
                }}
              >
                <SelectTrigger className="h-8 w-24">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="equals">Equals</SelectItem>
                  <SelectItem value="gt">Greater</SelectItem>
                  <SelectItem value="lt">Less</SelectItem>
                </SelectContent>
              </Select>
              <Input
                className="h-8"
                value={String(rule.value ?? "")}
                onChange={(event) => {
                  const next = [...rules];
                  next[index] = { ...rule, value: event.target.value };
                  onChange(next);
                }}
                placeholder="Value"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className="h-5 w-5 rounded-full border"
                    style={{
                      backgroundColor: color,
                      outline: rule.color === color ? "2px solid currentColor" : undefined,
                    }}
                    onClick={() => {
                      const next = [...rules];
                      next[index] = { ...rule, color };
                      onChange(next);
                    }}
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => onChange(rules.filter((_, i) => i !== index))}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" className="w-full" onClick={addRule}>
          <Plus className="mr-1 h-4 w-4" />
          Add rule
        </Button>
      </PopoverContent>
    </Popover>
  );
}
