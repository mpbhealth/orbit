"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateColumn } from "@/lib/actions/boards";
import { toast } from "@/lib/hooks/use-toast";
import type { ColumnOption } from "@/lib/columns";
import type { BoardColumn, Json } from "@/types/database.types";

const PRESET_COLORS = [
  "#6b7280",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#06b6d4",
  "#ec4899",
];

interface ColumnSettingsDialogProps {
  column: BoardColumn;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function readOptions(config: Json): ColumnOption[] {
  if (!config || typeof config !== "object" || Array.isArray(config)) return [];
  const options = (config as { options?: ColumnOption[] }).options;
  return Array.isArray(options) ? options : [];
}

export function ColumnSettingsDialog({
  column,
  open,
  onOpenChange,
}: ColumnSettingsDialogProps) {
  const [options, setOptions] = useState<ColumnOption[]>(() => readOptions(column.config));
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setOptions(readOptions(column.config));
    }
  }, [open, column.config]);

  const addOption = () => {
    setOptions((current) => [
      ...current,
      {
        id: `option_${Date.now()}`,
        label: `Option ${current.length + 1}`,
        color: PRESET_COLORS[current.length % PRESET_COLORS.length],
      },
    ]);
  };

  const updateOption = (id: string, patch: Partial<ColumnOption>) => {
    setOptions((current) =>
      current.map((option) => (option.id === id ? { ...option, ...patch } : option))
    );
  };

  const removeOption = (id: string) => {
    setOptions((current) => current.filter((option) => option.id !== id));
  };

  const handleSave = async () => {
    const cleaned = options
      .map((option) => ({
        ...option,
        label: option.label.trim(),
      }))
      .filter((option) => option.label.length > 0);

    if (cleaned.length === 0) {
      toast({
        title: "Need at least one option",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    const existingConfig =
      column.config && typeof column.config === "object" && !Array.isArray(column.config)
        ? (column.config as Record<string, unknown>)
        : {};
    const result = await updateColumn(column.id, {
      config: { ...existingConfig, options: cleaned },
    });
    setIsSaving(false);

    if (!result.success) {
      toast({
        title: result.error || "Could not save column",
        variant: "destructive",
      });
      return;
    }

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>Customize {column.name}</DialogTitle>
          <DialogDescription>
            Edit labels and colors for this {column.type} column.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
          {options.map((option) => (
            <div key={option.id} className="flex items-center gap-2">
              <Input
                value={option.label}
                onChange={(e) => updateOption(option.id, { label: e.target.value })}
                className="h-8"
              />
              <div className="flex gap-1">
                {PRESET_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Use color ${color}`}
                    onClick={() => updateOption(option.id, { color })}
                    className="h-5 w-5 rounded-full border"
                    style={{
                      backgroundColor: color,
                      outline: option.color === color ? "2px solid currentColor" : undefined,
                    }}
                  />
                ))}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => removeOption(option.id)}
                disabled={options.length <= 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={addOption}>
            <Plus className="mr-1 h-4 w-4" />
            Add option
          </Button>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
