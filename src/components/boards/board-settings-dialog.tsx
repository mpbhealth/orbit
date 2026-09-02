"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateBoard } from "@/lib/actions/boards";
import { BoardAppearanceFields } from "./board-appearance-fields";
import type { Board, BoardFolder, BoardVisibility } from "@/types/database.types";

interface BoardSettingsDialogProps {
  board: Board;
  folders: BoardFolder[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: () => void;
}

export function BoardSettingsDialog({
  board,
  folders,
  open,
  onOpenChange,
  onSaved,
}: BoardSettingsDialogProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [folderId, setFolderId] = useState(board.folder_id || "");
  const [visibility, setVisibility] = useState<BoardVisibility>(board.visibility || "workspace");
  const [color, setColor] = useState(board.color || "");
  const [icon, setIcon] = useState(board.icon || "");

  const handleSubmit = async (formData: FormData) => {
    setError(null);
    setPending(true);
    formData.set("folderId", folderId);
    formData.set("visibility", visibility);
    formData.set("color", color);
    formData.set("icon", icon);
    const result = await updateBoard(board.id, formData);
    setPending(false);

    if (!result.success) {
      setError(result.error || "Failed to update board");
      return;
    }

    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Board settings</DialogTitle>
          <DialogDescription>Name, folder, visibility, and appearance.</DialogDescription>
        </DialogHeader>
        <form action={handleSubmit}>
          <div className="grid gap-4 py-2 max-h-[70vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label htmlFor={`board-name-${board.id}`}>Board name</Label>
              <Input
                id={`board-name-${board.id}`}
                name="name"
                defaultValue={board.name}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`board-desc-${board.id}`}>Description</Label>
              <Textarea
                id={`board-desc-${board.id}`}
                name="description"
                defaultValue={board.description || ""}
                rows={3}
              />
            </div>
            <BoardAppearanceFields
              folders={folders}
              folderId={folderId}
              visibility={visibility}
              color={color}
              icon={icon}
              onFolderIdChange={setFolderId}
              onVisibilityChange={setVisibility}
              onColorChange={setColor}
              onIconChange={setIcon}
            />
            {error && (
              <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}
          </div>
          <DialogFooter className="mt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
