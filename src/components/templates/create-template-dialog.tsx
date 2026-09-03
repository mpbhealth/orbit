"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { Textarea } from "@/components/ui/textarea";
import { createTemplateAction } from "@/lib/actions/templates";
import type { TemplateJson } from "@/lib/utils/templates";
import { workspacePath } from "@/lib/nav";

interface CreateTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  onCreated: () => void;
}

// Default template structure
const DEFAULT_TEMPLATE: TemplateJson = {
  groups: [
    { name: "To Do", color: "#6b7280", position: 0 },
    { name: "In Progress", color: "#f59e0b", position: 1 },
    { name: "Done", color: "#10b981", position: 2 },
  ],
  columns: [
    {
      key: "status",
      name: "Status",
      type: "status",
      config: {
        options: [
          { id: "todo", label: "To Do", color: "#6b7280" },
          { id: "in_progress", label: "In Progress", color: "#f59e0b" },
          { id: "done", label: "Done", color: "#10b981" },
        ],
      },
      position: 0,
    },
    { key: "assignee", name: "Assignee", type: "person", config: {}, position: 1 },
    { key: "due_date", name: "Due Date", type: "date", config: {}, position: 2 },
    {
      key: "priority",
      name: "Priority",
      type: "status",
      config: {
        options: [
          { id: "low", label: "Low", color: "#6b7280" },
          { id: "medium", label: "Medium", color: "#f59e0b" },
          { id: "high", label: "High", color: "#ef4444" },
        ],
      },
      position: 3,
    },
    { key: "notes", name: "Notes", type: "text", config: { maxLength: 1000 }, position: 4 },
  ],
};

export function CreateTemplateDialog({
  open,
  onOpenChange,
  workspaceId,
  onCreated,
}: CreateTemplateDialogProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const result = await createTemplateAction(
      workspaceId,
      name,
      description || undefined,
      DEFAULT_TEMPLATE
    );

    if (!result.success) {
      setError(result.error || "Failed to create template");
      setIsLoading(false);
      return;
    }

    setName("");
    setDescription("");
    onOpenChange(false);
    onCreated();
    setIsLoading(false);
    if (result.data) {
      router.push(workspacePath(workspaceId, `templates/${result.data.id}/edit`));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create Template</DialogTitle>
            <DialogDescription>
              Create a board template with default groups and columns, then customize it in the editor.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Template Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Project Tracker, Sprint Board"
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what this template is best used for..."
                rows={3}
              />
            </div>

            <div className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
              <p className="font-medium mb-2">Default structure:</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>3 groups: To Do, In Progress, Done</li>
                <li>5 columns: Status, Assignee, Due Date, Priority, Notes</li>
              </ul>
            </div>

            {error && (
              <div className="text-sm text-destructive">{error}</div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !name.trim()}>
              {isLoading ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

