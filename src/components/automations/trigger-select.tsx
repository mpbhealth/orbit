"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AutomationTrigger, TriggerType } from "@/lib/automations/types";
import type { BoardColumn } from "@/types/database.types";

interface TriggerSelectProps {
  trigger: AutomationTrigger;
  onChange: (trigger: AutomationTrigger) => void;
  columns: BoardColumn[];
}

const TRIGGER_TYPES: { value: TriggerType; label: string; description: string }[] = [
  { value: "item_created", label: "Item Created", description: "When a new item is created" },
  { value: "status_change", label: "Status Changed", description: "When an item's status column changes" },
  { value: "assignee_changed", label: "Assignee Changed", description: "When an item is assigned or unassigned" },
  { value: "due_approaching", label: "Due Date Approaching", description: "When an item's due date is approaching" },
];

export function TriggerSelect({ trigger, onChange, columns }: TriggerSelectProps) {
  const statusColumns = columns.filter((c) => c.type === "status");

  const handleTypeChange = (type: TriggerType) => {
    onChange({ type, config: {} });
  };

  const handleConfigChange = (key: string, value: unknown) => {
    onChange({
      ...trigger,
      config: { ...trigger.config, [key]: value },
    });
  };

  return (
    <div className="space-y-4">
      <Select value={trigger.type} onValueChange={handleTypeChange}>
        <SelectTrigger>
          <SelectValue placeholder="Select trigger" />
        </SelectTrigger>
        <SelectContent>
          {TRIGGER_TYPES.map((type) => (
            <SelectItem key={type.value} value={type.value}>
              <div className="flex flex-col">
                <span>{type.label}</span>
                <span className="text-xs text-muted-foreground">{type.description}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Status change config */}
      {trigger.type === "status_change" && statusColumns.length > 0 && (
        <div className="grid gap-3 p-3 bg-muted/50 rounded-lg">
          <div className="grid gap-2">
            <Label className="text-sm">From status (optional)</Label>
            <Select
              value={trigger.config.fromStatus || ""}
              onValueChange={(v) => handleConfigChange("fromStatus", v || undefined)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Any status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Any status</SelectItem>
                {statusColumns.map((col) => {
                  const options = (col.config as { options?: Array<{ id: string; label: string }> })?.options || [];
                  return options.map((opt) => (
                    <SelectItem key={`${col.id}-${opt.id}`} value={opt.id}>
                      {col.name}: {opt.label}
                    </SelectItem>
                  ));
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label className="text-sm">To status (optional)</Label>
            <Select
              value={trigger.config.toStatus || ""}
              onValueChange={(v) => handleConfigChange("toStatus", v || undefined)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Any status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Any status</SelectItem>
                {statusColumns.map((col) => {
                  const options = (col.config as { options?: Array<{ id: string; label: string }> })?.options || [];
                  return options.map((opt) => (
                    <SelectItem key={`${col.id}-${opt.id}`} value={opt.id}>
                      {col.name}: {opt.label}
                    </SelectItem>
                  ));
                })}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Due approaching config */}
      {trigger.type === "due_approaching" && (
        <div className="grid gap-2 p-3 bg-muted/50 rounded-lg">
          <Label className="text-sm">Days before due date</Label>
          <Input
            type="number"
            min={1}
            max={30}
            value={trigger.config.daysBeforeDue || 1}
            onChange={(e) => handleConfigChange("daysBeforeDue", parseInt(e.target.value) || 1)}
            className="w-32"
          />
        </div>
      )}
    </div>
  );
}

