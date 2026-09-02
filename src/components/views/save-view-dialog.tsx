"use client";

import { useState, useEffect } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createViewAction, updateViewAction } from "@/lib/actions/views";
import type { ViewConfig } from "@/lib/views/config";
import type { BoardView } from "@/types/database.types";

interface SaveViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardId: string;
  config: ViewConfig;
  existingView: BoardView | null;
  onSaved: () => void;
}

export function SaveViewDialog({
  open,
  onOpenChange,
  boardId,
  config,
  existingView,
  onSaved,
}: SaveViewDialogProps) {
  const [name, setName] = useState("");
  const [visibility, setVisibility] = useState<"private" | "shared">("private");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (existingView) {
      setName(existingView.name);
      setVisibility(existingView.visibility);
    } else {
      setName("");
      setVisibility("private");
    }
  }, [existingView, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      if (existingView) {
        const result = await updateViewAction(existingView.id, {
          name,
          visibility,
          config,
        });
        if (!result.success) {
          setError(result.error || "Failed to update view");
          return;
        }
      } else {
        const result = await createViewAction(boardId, name, config, visibility);
        if (!result.success) {
          setError(result.error || "Failed to create view");
          return;
        }
      }
      onSaved();
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {existingView ? "Edit View" : "Save View"}
            </DialogTitle>
            <DialogDescription>
              {existingView
                ? "Update this saved view with your current filters and settings."
                : "Save your current filters, sorts, and column settings as a view."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">View Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., My Tasks, Overdue Items"
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="visibility">Visibility</Label>
              <Select value={visibility} onValueChange={(v) => setVisibility(v as "private" | "shared")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="private">
                    <div className="flex flex-col">
                      <span>Private</span>
                      <span className="text-xs text-muted-foreground">Only you can see this view</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="shared">
                    <div className="flex flex-col">
                      <span>Shared</span>
                      <span className="text-xs text-muted-foreground">All board members can see this view</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {config.filters.length > 0 && (
              <div className="text-sm text-muted-foreground">
                <span className="font-medium">{config.filters.length}</span> filter group(s) will be saved
              </div>
            )}
            {config.sorts.length > 0 && (
              <div className="text-sm text-muted-foreground">
                <span className="font-medium">{config.sorts.length}</span> sort(s) will be saved
              </div>
            )}
            {config.hiddenColumns.length > 0 && (
              <div className="text-sm text-muted-foreground">
                <span className="font-medium">{config.hiddenColumns.length}</span> column(s) hidden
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
            <Button type="submit" disabled={isLoading || !name.trim()}>
              {isLoading ? "Saving..." : existingView ? "Update View" : "Save View"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

