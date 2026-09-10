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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { addWidgetAction, type WidgetType, type WidgetSize } from "@/lib/actions/dashboards";
import type { Board } from "@/types/database.types";

interface AddWidgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dashboardId: string;
  boards: Board[];
  onAdded: () => void;
}

const WIDGET_TYPES: { value: WidgetType; label: string; description: string }[] = [
  { value: "overdue_count", label: "Overdue Count", description: "Shows the number of overdue items" },
  { value: "items_by_status", label: "Items by Status", description: "Chart showing item distribution by status" },
  { value: "items_by_assignee", label: "Items by Assignee", description: "Chart showing workload per person" },
  { value: "recent_activity", label: "Recent Activity", description: "Feed of recent actions in the workspace" },
  { value: "time_logged", label: "Time Logged", description: "Time tracked this week vs last week" },
  { value: "team_workload", label: "Team Workload", description: "Team members and their assigned items" },
  { value: "throughput", label: "Throughput", description: "Items created per week" },
  { value: "aging", label: "Item Aging", description: "How long items have been open" },
];

export function AddWidgetDialog({
  open,
  onOpenChange,
  dashboardId,
  boards,
  onAdded,
}: AddWidgetDialogProps) {
  const [widgetType, setWidgetType] = useState<WidgetType>("overdue_count");
  const [size, setSize] = useState<WidgetSize>("medium");
  const [boardId, setBoardId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const result = await addWidgetAction(
      dashboardId,
      widgetType,
      boardId ? { boardId } : {},
      size
    );

    if (!result.success) {
      setError(result.error || "Failed to add widget");
      setIsLoading(false);
      return;
    }

    setWidgetType("overdue_count");
    setSize("medium");
    setBoardId("");
    onOpenChange(false);
    onAdded();
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add Widget</DialogTitle>
            <DialogDescription>
              Choose a widget type to add to your dashboard.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-6 py-4">
            {/* Widget Type */}
            <div className="grid gap-3">
              <Label>Widget Type</Label>
              <RadioGroup
                value={widgetType}
                onValueChange={(v) => setWidgetType(v as WidgetType)}
                className="grid gap-2"
              >
                {WIDGET_TYPES.map((type) => (
                  <div
                    key={type.value}
                    className="flex items-center space-x-3 border rounded-lg p-3 cursor-pointer hover:bg-muted/50"
                    onClick={() => setWidgetType(type.value)}
                  >
                    <RadioGroupItem value={type.value} id={type.value} />
                    <div className="flex-1">
                      <Label htmlFor={type.value} className="cursor-pointer font-medium">
                        {type.label}
                      </Label>
                      <p className="text-xs text-muted-foreground">{type.description}</p>
                    </div>
                  </div>
                ))}
              </RadioGroup>
            </div>

            {/* Size */}
            <div className="grid gap-2">
              <Label>Size</Label>
              <Select value={size} onValueChange={(v) => setSize(v as WidgetSize)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="small">Small (1 column)</SelectItem>
                  <SelectItem value="medium">Medium (2 columns)</SelectItem>
                  <SelectItem value="large">Large (3 columns)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Board Filter */}
            {widgetType !== "recent_activity" && (
              <div className="grid gap-2">
                <Label>Board (optional)</Label>
                <Select value={boardId} onValueChange={setBoardId}>
                  <SelectTrigger>
                    <SelectValue placeholder="All boards" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All boards</SelectItem>
                    {boards.map((board) => (
                      <SelectItem key={board.id} value={board.id}>
                        {board.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {error && (
              <div className="text-sm text-destructive">{error}</div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Adding..." : "Add Widget"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

