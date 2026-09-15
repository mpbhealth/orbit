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
import { Badge } from "@/components/ui/badge";
import { createBoardFromTemplateAction } from "@/lib/actions/templates";
import { themedTint } from "@/lib/utils/contrast";
import { parseTemplateJson } from "@/lib/utils/templates";
import type { BoardTemplate } from "@/types/database.types";

interface UseTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  template: BoardTemplate;
  workspaceId: string;
  onCreated: (boardId: string) => void;
}

export function UseTemplateDialog({
  open,
  onOpenChange,
  template,
  workspaceId,
  onCreated,
}: UseTemplateDialogProps) {
  const [boardName, setBoardName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const templateJson = parseTemplateJson(template.template_json);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    const result = await createBoardFromTemplateAction(
      template.id,
      workspaceId,
      boardName
    );

    if (!result.success) {
      setError(result.error || "Failed to create board from template");
      setIsLoading(false);
      return;
    }

    setBoardName("");
    onOpenChange(false);
    if (result.data?.boardId) {
      onCreated(result.data.boardId);
    }
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create Board from Template</DialogTitle>
            <DialogDescription>
              Create a new board using the &quot;{template.name}&quot; template.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="boardName">Board Name</Label>
              <Input
                id="boardName"
                value={boardName}
                onChange={(e) => setBoardName(e.target.value)}
                placeholder="e.g., Q1 Marketing Campaign"
                required
                autoFocus
              />
            </div>

            <div className="bg-muted/50 p-4 rounded-lg space-y-3">
              <p className="font-medium text-sm">Template includes:</p>
              
              <div>
                <p className="text-xs text-muted-foreground mb-1.5">Groups</p>
                <div className="flex flex-wrap gap-1.5">
                  {templateJson.groups.map((group, i) => (
                    <Badge
                      key={i}
                      variant="outline"
                      className="text-xs"
                      style={{
                        borderColor: group.color,
                        color: themedTint(group.color),
                      }}
                    >
                      {group.name}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs text-muted-foreground mb-1.5">Columns</p>
                <div className="flex flex-wrap gap-1.5">
                  {templateJson.columns.map((column, i) => (
                    <Badge key={i} variant="secondary" className="text-xs">
                      {column.name}
                      <span className="ml-1 opacity-60">({column.type})</span>
                    </Badge>
                  ))}
                </div>
              </div>

              {templateJson.sampleItems && templateJson.sampleItems.length > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground">
                    + {templateJson.sampleItems.length} sample items will be created
                  </p>
                </div>
              )}
            </div>

            {error && (
              <div className="text-sm text-destructive">{error}</div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || !boardName.trim()}>
              {isLoading ? "Creating..." : "Create Board"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

