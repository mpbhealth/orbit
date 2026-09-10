"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, LayoutTemplate, Lock, MoreHorizontal, Settings, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatRelativeTime } from "@/lib/utils/dates";
import { deleteBoard, duplicateBoardAction } from "@/lib/actions/boards";
import { useToast } from "@/lib/hooks/use-toast";
import { visibilityLabel } from "@/lib/boards/appearance";
import { BoardGlyph } from "./board-appearance-fields";
import { BoardSettingsDialog } from "./board-settings-dialog";
import { SaveAsTemplateDialog } from "@/components/templates/save-as-template-dialog";
import { boardPath } from "@/lib/nav";
import type { Board, BoardFolder } from "@/types/database.types";

interface BoardCardProps {
  board: Board;
  workspaceId: string;
  folders: BoardFolder[];
  canManage: boolean;
}

export function BoardCard({ board, workspaceId, folders, canManage }: BoardCardProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [pending, setPending] = useState(false);

  const handleDelete = async () => {
    if (!confirm(`Move “${board.name}” to the recycle bin?`)) return;
    setPending(true);
    const result = await deleteBoard(board.id);
    setPending(false);
    if (!result.success) {
      toast({ title: "Could not delete board", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Board moved to recycle bin" });
    router.refresh();
  };

  const handleDuplicate = async () => {
    setPending(true);
    const result = await duplicateBoardAction(board.id, true);
    setPending(false);
    if (!result.success || !result.data) {
      toast({ title: "Could not duplicate board", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Board duplicated" });
    router.push(boardPath(workspaceId, result.data.id));
  };

  return (
    <>
      <div className="relative">
        <Link href={boardPath(workspaceId, board.id)}>
          <Card className="group cursor-pointer rounded-[var(--work-radius)] transition-all hover:shadow-md hover:border-primary/50">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-1 pt-3 pr-12">
              <div className="flex items-center gap-3 min-w-0">
                <BoardGlyph color={board.color} icon={board.icon} />
                <div className="min-w-0">
                  <CardTitle className="text-base font-semibold group-hover:text-primary transition-colors truncate">
                    {board.name}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Created {formatRelativeTime(board.created_at)}
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {board.visibility === "private" && (
                <p className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="h-3 w-3" />
                  {visibilityLabel(board.visibility)}
                </p>
              )}
              {board.description ? (
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {board.description}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground/50 italic">
                  No description
                </p>
              )}
            </CardContent>
          </Card>
        </Link>
        {canManage && (
          <div className="absolute right-2 top-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  disabled={pending}
                  aria-label="Board actions"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                  <Settings className="mr-2 h-4 w-4" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleDuplicate}>
                  <Copy className="mr-2 h-4 w-4" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setTemplateOpen(true)}>
                  <LayoutTemplate className="mr-2 h-4 w-4" />
                  Save as template
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive" onSelect={handleDelete}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
      <BoardSettingsDialog
        board={board}
        folders={folders}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={() => router.refresh()}
      />
      <SaveAsTemplateDialog
        open={templateOpen}
        onOpenChange={setTemplateOpen}
        workspaceId={workspaceId}
        boardId={board.id}
        boardName={board.name}
      />
    </>
  );
}
