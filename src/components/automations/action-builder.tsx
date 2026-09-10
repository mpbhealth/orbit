"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AutomationAction, ActionType } from "@/lib/automations/types";
import type { BoardColumn, BoardGroup } from "@/types/database.types";

interface ActionBuilderProps {
  actions: AutomationAction[];
  onChange: (actions: AutomationAction[]) => void;
  columns: BoardColumn[];
  groups: BoardGroup[];
  members: Array<{ id: string; full_name: string | null }>;
}

const ACTION_TYPES: { value: ActionType; label: string }[] = [
  { value: "assign_user", label: "Assign to user" },
  { value: "set_due_date", label: "Set due date" },
  { value: "post_comment", label: "Post a comment" },
  { value: "notify", label: "Send notification" },
  { value: "move_group", label: "Move to group" },
  { value: "set_column", label: "Set column value" },
];

export function ActionBuilder({
  actions,
  onChange,
  columns,
  groups,
  members,
}: ActionBuilderProps) {
  const addAction = () => {
    onChange([...actions, { type: "assign_user", config: {} }]);
  };

  const removeAction = (index: number) => {
    onChange(actions.filter((_, i) => i !== index));
  };

  const updateAction = (index: number, updates: Partial<AutomationAction>) => {
    const newActions = [...actions];
    newActions[index] = { ...newActions[index], ...updates };
    onChange(newActions);
  };

  const updateActionConfig = (index: number, key: string, value: unknown) => {
    const newActions = [...actions];
    newActions[index] = {
      ...newActions[index],
      config: { ...newActions[index].config, [key]: value },
    };
    onChange(newActions);
  };

  return (
    <div className="space-y-3">
      {actions.length === 0 ? (
        <div className="text-sm text-muted-foreground p-4 border border-dashed rounded-lg text-center">
          No actions added. Click &quot;Add action&quot; to get started.
        </div>
      ) : (
        actions.map((action, index) => (
          <div key={index} className="border rounded-lg p-3 space-y-3">
            <div className="flex items-center gap-2">
              <Select
                value={action.type}
                onValueChange={(v) => updateAction(index, { type: v as ActionType, config: {} })}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACTION_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeAction(index)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Action-specific config */}
            {action.type === "assign_user" && (
              <Select
                value={action.config.userId || ""}
                onValueChange={(v) => updateActionConfig(index, "userId", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select user" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.full_name || "Unnamed user"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {action.type === "set_due_date" && (
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={365}
                  value={action.config.daysFromNow || 0}
                  onChange={(e) => updateActionConfig(index, "daysFromNow", parseInt(e.target.value) || 0)}
                  className="w-20"
                />
                <span className="text-sm text-muted-foreground">days from now</span>
              </div>
            )}

            {action.type === "post_comment" && (
              <Textarea
                placeholder="Comment text..."
                value={action.config.comment || ""}
                onChange={(e) => updateActionConfig(index, "comment", e.target.value)}
                rows={2}
              />
            )}

            {action.type === "move_group" && (
              <Select
                value={action.config.groupId || ""}
                onValueChange={(v) => updateActionConfig(index, "groupId", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select group" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {action.type === "set_column" && (
              <div className="space-y-2">
                <Select
                  value={action.config.columnId || ""}
                  onValueChange={(v) => updateActionConfig(index, "columnId", v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select column" />
                  </SelectTrigger>
                  <SelectContent>
                    {columns.map((col) => (
                      <SelectItem key={col.id} value={col.id}>
                        {col.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {action.config.columnId && (
                  <Input
                    placeholder="Value"
                    value={String(action.config.columnValue ?? action.config.value ?? "")}
                    onChange={(e) => {
                      const next = [...actions];
                      next[index] = {
                        ...next[index],
                        config: {
                          ...next[index].config,
                          columnValue: e.target.value,
                          value: e.target.value,
                        },
                      };
                      onChange(next);
                    }}
                  />
                )}
              </div>
            )}

            {action.type === "notify" && (
              <Select
                value={action.config.userId || (action.config.notifyUserIds || [])[0] || ""}
                onValueChange={(v) => {
                  const next = [...actions];
                  next[index] = {
                    ...next[index],
                    config: { ...next[index].config, userId: v, notifyUserIds: [v] },
                  };
                  onChange(next);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select user to notify" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.full_name || "Unnamed user"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        ))
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={addAction}
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" />
        Add action
      </Button>
    </div>
  );
}

