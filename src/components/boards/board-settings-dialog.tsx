"use client";

import { useEffect, useState } from "react";
import { Copy, Loader2 } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { updateBoard } from "@/lib/actions/boards";
import { getBoardSettingsContext } from "@/lib/actions/permissions";
import { getBoardShareUrlAction } from "@/lib/actions/share";
import { BoardGuests } from "@/components/settings/board-guests";
import { BoardPermissions } from "@/components/settings/board-permissions";
import { ColumnPermissions } from "@/components/settings/member-permissions";
import { BoardAppearanceFields } from "./board-appearance-fields";
import type { Board, BoardColumn, BoardFolder, BoardVisibility, Profile } from "@/types/database.types";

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
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  useEffect(() => {
    if (!open) return;
    setFolderId(board.folder_id || "");
    setVisibility(board.visibility || "workspace");
    setColor(board.color || "");
    setIcon(board.icon || "");
    void getBoardSettingsContext(board.id).then((context) => {
      setColumns(context.columns);
      setMembers(context.members);
      setCanManage(context.canManage);
    });
    if ((board.visibility || "workspace") === "shareable" || visibility === "shareable") {
      void getBoardShareUrlAction(board.id).then((url) => setShareUrl(url || ""));
    }
  }, [open, board, visibility]);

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

  const copyShareLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px]">
        <DialogHeader>
          <DialogTitle>Board settings</DialogTitle>
          <DialogDescription>Name, visibility, permissions, and share link.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="general">
          <TabsList className="mb-3">
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="permissions">People</TabsTrigger>
            <TabsTrigger value="columns">Columns</TabsTrigger>
          </TabsList>
          <TabsContent value="general">
            <form action={handleSubmit}>
              <div className="grid gap-4 py-2 max-h-[60vh] overflow-y-auto pr-1">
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
                {visibility === "shareable" && (
                  <div className="space-y-2">
                    <Label>Invite link</Label>
                    <div className="flex gap-2">
                      <Input readOnly value={shareUrl} className="text-xs" />
                      <Button type="button" variant="outline" onClick={() => void copyShareLink()}>
                        <Copy className="mr-1 h-4 w-4" />
                        {copied ? "Copied" : "Copy"}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Workspace members with this link open the board. People outside the workspace
                      still need a workspace invite.
                    </p>
                  </div>
                )}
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
          </TabsContent>
          <TabsContent value="permissions" className="max-h-[60vh] overflow-y-auto space-y-4">
            <LearnSpot id="boards.permissions" className="block space-y-4">
            <BoardPermissions
              boardId={board.id}
              workspaceMembers={members}
              canManage={canManage}
            />
            <BoardGuests boardId={board.id} canManage={canManage} />
            </LearnSpot>
          </TabsContent>
          <TabsContent value="columns" className="max-h-[60vh] overflow-y-auto">
            <LearnSpot id="boards.columns" className="block">
            <ColumnPermissions boardId={board.id} columns={columns} canManage={canManage} />
            </LearnSpot>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
