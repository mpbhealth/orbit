"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Plus, Loader2 } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { createBoard } from "@/lib/actions/boards";
import { BoardAppearanceFields } from "./board-appearance-fields";
import type { BoardVisibility } from "@/types/database.types";
import type { ReactNode } from "react";

interface CreateBoardDialogProps {
  workspaceId: string;
  folders?: Array<{ id: string; name: string }>;
  trigger?: ReactNode;
  onCreated?: (boardId: string) => void;
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" disabled={pending}>
      {pending ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Creating...
        </>
      ) : (
        "Create Board"
      )}
    </Button>
  );
}

export function CreateBoardDialog({
  workspaceId,
  folders = [],
  trigger,
  onCreated,
}: CreateBoardDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folderId, setFolderId] = useState("");
  const [visibility, setVisibility] = useState<BoardVisibility>("workspace");
  const [color, setColor] = useState("");
  const [icon, setIcon] = useState("");

  const handleSubmit = async (formData: FormData) => {
    setError(null);
    formData.append("workspaceId", workspaceId);
    formData.set("folderId", folderId);
    formData.set("visibility", visibility);
    formData.set("color", color);
    formData.set("icon", icon);

    const result = await createBoard(formData);

    if (!result.success) {
      setError(result.error || "Failed to create board");
      return;
    }

    setOpen(false);
    if (result.data?.id) {
      onCreated?.(result.data.id);
      router.push(`/workspaces/${workspaceId}/boards/${result.data.id}`);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setError(null);
          setFolderId("");
          setVisibility("workspace");
          setColor("");
          setIcon("");
        }
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Board
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Create Board</DialogTitle>
          <DialogDescription>
            Create a new board to organize your tasks and projects.
          </DialogDescription>
        </DialogHeader>
        <form action={handleSubmit}>
          <div className="grid gap-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="space-y-2">
              <Label htmlFor="name">Board Name</Label>
              <Input
                id="name"
                name="name"
                placeholder="e.g., Q1 Marketing Campaign"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="What is this board for?"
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
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <SubmitButton />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
