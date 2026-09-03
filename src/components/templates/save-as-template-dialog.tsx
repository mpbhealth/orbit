"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { createTemplateFromBoardAction } from "@/lib/actions/templates";
import { toast } from "@/lib/hooks/use-toast";
import { workspacePath } from "@/lib/nav";

interface SaveAsTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  boardId: string;
  boardName: string;
}

export function SaveAsTemplateDialog({
  open,
  onOpenChange,
  workspaceId,
  boardId,
  boardName,
}: SaveAsTemplateDialogProps) {
  const router = useRouter();
  const [name, setName] = useState(`${boardName} template`);
  const [description, setDescription] = useState("");
  const [includeSampleItems, setIncludeSampleItems] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    const result = await createTemplateFromBoardAction(
      boardId,
      workspaceId,
      name.trim(),
      description.trim() || undefined,
      includeSampleItems
    );
    setIsSaving(false);
    if (!result.success || !result.data) {
      toast({
        title: "Could not save template",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    onOpenChange(false);
    router.push(workspacePath(workspaceId, `templates/${result.data.id}/edit`));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={(event) => void handleSubmit(event)}>
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              Capture this board&apos;s groups and columns so the team can reuse it.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="template-from-board-name">Template name</Label>
              <Input
                id="template-from-board-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="template-from-board-description">Description</Label>
              <Textarea
                id="template-from-board-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={includeSampleItems}
                onCheckedChange={(checked) => setIncludeSampleItems(checked === true)}
              />
              Include up to 10 current items as samples
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving || !name.trim()}>
              {isSaving ? "Saving…" : "Save and edit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
