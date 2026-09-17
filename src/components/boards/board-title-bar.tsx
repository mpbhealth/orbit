"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ChevronDown,
  Copy,
  Plug,
  Trash2,
  UserPlus,
  Zap,
} from "lucide-react";
import { BoardGlyph } from "@/components/boards/board-appearance-fields";
import { useBoardView } from "@/components/boards/board-view-context";
import { Badge } from "@/components/ui/badge";
import { BoardSettingsDialog } from "@/components/boards/board-settings-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { deleteBoard, duplicateBoardAction, renameBoardAction } from "@/lib/actions/boards";
import { workspacePath } from "@/lib/nav";
import { toast } from "@/lib/hooks/use-toast";
import type { Board, BoardFolder } from "@/types/database.types";

interface BoardTitleBarProps {
  workspaceId: string;
  boardId: string;
  boardName: string;
  boardColor?: string | null;
  boardIcon?: string | null;
  folders?: BoardFolder[];
}

export function BoardTitleBar({
  workspaceId,
  boardId,
  boardName,
  boardColor,
  boardIcon,
  folders = [],
}: BoardTitleBarProps) {
  const router = useRouter();
  const { opensSupportTicket } = useBoardView();
  const [name, setName] = useState(boardName);
  const [renameOpen, setRenameOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftName, setDraftName] = useState(boardName);

  const board: Board = {
    id: boardId,
    workspace_id: workspaceId,
    name,
    description: null,
    created_by: "",
    created_at: "",
    deleted_at: null,
    folder_id: null,
    visibility: "workspace",
    color: boardColor ?? null,
    icon: boardIcon ?? null,
    position: 0,
    external_source: null,
    external_id: null,
  };

  const saveName = async () => {
    const next = draftName.trim();
    if (!next || next === name) {
      setRenameOpen(false);
      return;
    }
    const result = await renameBoardAction(boardId, next);
    if (!result.success) {
      toast({ title: result.error || "Could not rename", variant: "destructive" });
      return;
    }
    setName(next);
    setRenameOpen(false);
    router.refresh();
  };

  return (
    <div className="flex h-10 items-center justify-between gap-2 border-b bg-card px-3 lg:h-11 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <BoardGlyph color={boardColor} icon={boardIcon} size="md" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex min-w-0 items-center gap-1 rounded-md px-1 py-0.5 text-left hover:bg-accent"
            >
              <span className="truncate text-base font-semibold">{name}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem
              onClick={() => {
                setDraftName(name);
                setRenameOpen(true);
              }}
            >
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setSettingsOpen(true)}>Settings</DropdownMenuItem>
            <DropdownMenuItem asChild className="lg:hidden">
              <Link href={workspacePath(workspaceId, "admin/integrations")}>
                <Plug className="mr-2 h-4 w-4" />
                Integrate
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="lg:hidden">
              <Link href={workspacePath(workspaceId, "automations")}>
                <Zap className="mr-2 h-4 w-4" />
                Automate
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem className="lg:hidden" onClick={() => setSettingsOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" />
              Invite
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="lg:hidden">
              <Link href={workspacePath(workspaceId, "dashboard")}>
                <Activity className="mr-2 h-4 w-4" />
                Activity
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={async () => {
                const result = await duplicateBoardAction(boardId, true);
                if (!result.success || !result.data) {
                  toast({ title: result.error || "Could not duplicate", variant: "destructive" });
                  return;
                }
                router.push(`/workspaces/${workspaceId}/boards/${result.data.id}`);
              }}
            >
              <Copy className="mr-2 h-4 w-4" />
              Duplicate
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={async () => {
                if (!window.confirm(`Delete “${name}”?`)) return;
                const result = await deleteBoard(boardId);
                if (!result.success) {
                  toast({ title: result.error || "Could not delete", variant: "destructive" });
                  return;
                }
                router.push(workspacePath(workspaceId, "boards"));
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {opensSupportTicket && (
          <Badge
            variant="secondary"
            className="hidden shrink-0 font-normal sm:inline-flex"
            title="The first person assigned on a row opens one ARYX Support ticket."
          >
            Support tickets
          </Badge>
        )}
      </div>

      <div className="hidden shrink-0 items-center gap-1 lg:flex">
        <Button variant="ghost" size="sm" className="h-8 gap-1.5" asChild>
          <Link href={workspacePath(workspaceId, "admin/integrations")}>
            <Plug className="h-4 w-4" />
            <span className="hidden sm:inline">Integrate</span>
          </Link>
        </Button>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5" asChild>
          <Link href={workspacePath(workspaceId, "automations")}>
            <Zap className="h-4 w-4" />
            <span className="hidden sm:inline">Automate</span>
          </Link>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5"
          onClick={() => setSettingsOpen(true)}
        >
          <UserPlus className="h-4 w-4" />
          <span className="hidden sm:inline">Invite</span>
        </Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
          <Link href={workspacePath(workspaceId, "dashboard")} aria-label="Activity">
            <Activity className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename board</DialogTitle>
          </DialogHeader>
          <Input
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void saveName();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button type="button" onClick={() => void saveName()}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BoardSettingsDialog
        board={board}
        folders={folders}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
