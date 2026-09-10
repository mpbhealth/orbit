"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TriggerSelect } from "./trigger-select";
import { ActionBuilder } from "./action-builder";
import { ConditionBuilder } from "./condition-builder";
import { createAutomationAction, updateAutomationAction } from "@/lib/actions/automations";
import type { AutomationTrigger, AutomationAction, AutomationCondition } from "@/lib/automations/types";
import type { AutomationRule, BoardColumn, BoardGroup } from "@/types/database.types";

interface RuleBuilderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  boardId?: string;
  columns: BoardColumn[];
  groups: BoardGroup[];
  members: Array<{ id: string; full_name: string | null }>;
  existingRule?: AutomationRule | null;
  onSaved: () => void;
}

export function RuleBuilder({
  open,
  onOpenChange,
  workspaceId,
  boardId,
  columns,
  groups,
  members,
  existingRule,
  onSaved,
}: RuleBuilderProps) {
  const [name, setName] = useState(existingRule?.name || "");
  const [trigger, setTrigger] = useState<AutomationTrigger>(
    existingRule?.trigger
      ? (existingRule.trigger as unknown as AutomationTrigger)
      : { type: "item_created", config: {} }
  );
  const [actions, setActions] = useState<AutomationAction[]>(
    existingRule?.actions
      ? (existingRule.actions as unknown as AutomationAction[])
      : []
  );
  const [conditions, setConditions] = useState<AutomationCondition[]>(
    existingRule?.conditions
      ? (existingRule.conditions as unknown as AutomationCondition[])
      : []
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (actions.length === 0) {
      setError("Please add at least one action");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      if (existingRule) {
        const result = await updateAutomationAction(existingRule.id, {
          name,
          trigger,
          actions,
          conditions,
        });
        if (!result.success) {
          setError(result.error || "Failed to update automation");
          return;
        }
      } else {
        const result = await createAutomationAction(
          workspaceId,
          boardId || null,
          name,
          trigger,
          actions,
          conditions
        );
        if (!result.success) {
          setError(result.error || "Failed to create automation");
          return;
        }
      }

      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {existingRule ? "Edit Automation" : "Create Automation"}
            </DialogTitle>
            <DialogDescription>
              Set up an automation to run actions when specific events occur.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 py-4">
            {/* Name */}
            <div className="grid gap-2">
              <Label htmlFor="name">Automation Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Assign to reviewer when status changes"
                required
              />
            </div>

            {/* Trigger */}
            <div className="grid gap-2">
              <Label>When this happens...</Label>
              <TriggerSelect
                trigger={trigger}
                onChange={setTrigger}
                columns={columns}
              />
            </div>

            <div className="grid gap-2">
              <Label>Only if...</Label>
              <ConditionBuilder
                conditions={conditions}
                onChange={setConditions}
                columns={columns}
              />
            </div>

            {/* Actions */}
            <div className="grid gap-2">
              <Label>Do this...</Label>
              <ActionBuilder
                actions={actions}
                onChange={setActions}
                columns={columns}
                groups={groups}
                members={members}
              />
            </div>

            {error && (
              <div className="text-sm text-destructive">{error}</div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !name.trim() || actions.length === 0}>
              {isLoading ? "Saving..." : existingRule ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

