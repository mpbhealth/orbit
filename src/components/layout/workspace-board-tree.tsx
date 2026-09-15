"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, Folder, LayoutGrid, Plus, Search } from "lucide-react";
import { listWorkspaceNavAction } from "@/lib/actions/boards";
import { filterNavTree, type NavBoard, type NavFolder } from "@/lib/nav/workspace-tree";
import { boardPath, workspacePath } from "@/lib/nav";
import { canCreateBoards } from "@/lib/utils/permissions";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreateBoardDialog } from "@/components/boards/create-board-dialog";
import { CreateFolderDialog } from "@/components/boards/create-folder-dialog";
import { LearnSpot } from "@/components/learn/LearnSpot";
import type { WorkspaceMembership } from "@/types/database.types";

interface WorkspaceBoardTreeProps {
  workspaceId: string;
  workspaceRole: WorkspaceMembership["role"] | null;
  onNavigate?: () => void;
}

export function WorkspaceBoardTree({
  workspaceId,
  workspaceRole,
  onNavigate,
}: WorkspaceBoardTreeProps) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [folders, setFolders] = useState<NavFolder[]>([]);
  const [boards, setBoards] = useState<NavBoard[]>([]);
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const canCreate = canCreateBoards(workspaceRole);

  const refresh = useCallback(async () => {
    const data = await listWorkspaceNavAction(workspaceId);
    setFolders(data.folders);
    setBoards(data.boards);
    setOpenFolders((current) => {
      if (current.size > 0) return current;
      return new Set(data.folders.map((folder) => folder.id));
    });
    setLoaded(true);
  }, [workspaceId]);

  useEffect(() => {
    setLoaded(false);
    setQuery("");
    void refresh();
  }, [refresh]);

  const tree = useMemo(() => filterNavTree(folders, boards, query), [folders, boards, query]);

  const toggleFolder = (folderId: string) => {
    setOpenFolders((current) => {
      const next = new Set(current);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-1 px-1">
        <LearnSpot id="nav.boards" className="min-w-0 flex-1">
          <Link
            href={workspacePath(workspaceId, "boards")}
            onClick={onNavigate}
            data-tour="nav-boards"
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5 text-xs font-semibold uppercase tracking-wider",
              pathname === workspacePath(workspaceId, "boards")
                ? "text-foreground"
                : "text-foreground/65 hover:text-foreground"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
            Boards
          </Link>
        </LearnSpot>
        {canCreate && (
          <div className="flex items-center">
            <CreateFolderDialog
              workspaceId={workspaceId}
              onCreated={() => void refresh()}
              trigger={
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Add folder">
                  <Folder className="h-3.5 w-3.5" />
                </Button>
              }
            />
            <CreateBoardDialog
              workspaceId={workspaceId}
              folders={folders}
              onCreated={() => void refresh()}
              trigger={
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Add board">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              }
            />
          </div>
        )}
      </div>

      <div className="relative px-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search boards"
          className="h-7 border-0 bg-muted/50 pl-8 text-xs shadow-none"
        />
      </div>

      {!loaded ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">Loading boards…</p>
      ) : boards.length === 0 && folders.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">
          No boards yet.{canCreate ? " Add one to start." : ""}
        </p>
      ) : (
        <nav className="space-y-1" aria-label="Workspace boards">
          {tree.folders.map(({ folder, boards: folderBoards }) => {
            const open = openFolders.has(folder.id) || Boolean(query.trim());
            return (
              <div key={folder.id}>
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:text-foreground"
                >
                  {open ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <Folder className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{folder.name}</span>
                  <span className="ml-auto text-[10px]">{folderBoards.length}</span>
                </button>
                {open &&
                  folderBoards.map((board) => (
                    <BoardRow
                      key={board.id}
                      workspaceId={workspaceId}
                      board={board}
                      pathname={pathname}
                      indented
                      onNavigate={onNavigate}
                    />
                  ))}
              </div>
            );
          })}
          {tree.unfiled.map((board) => (
            <BoardRow
              key={board.id}
              workspaceId={workspaceId}
              board={board}
              pathname={pathname}
              onNavigate={onNavigate}
            />
          ))}
        </nav>
      )}
    </div>
  );
}

function BoardRow({
  workspaceId,
  board,
  pathname,
  indented,
  onNavigate,
}: {
  workspaceId: string;
  board: NavBoard;
  pathname: string;
  indented?: boolean;
  onNavigate?: () => void;
}) {
  const href = boardPath(workspaceId, board.id);
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex min-h-8 items-center gap-2 rounded-md px-2 py-1 text-sm",
        indented && "pl-8",
        active
          ? "bg-primary/12 font-medium text-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: board.color || "hsl(var(--primary))" }}
        aria-hidden
      />
      <span className="truncate">{board.name}</span>
    </Link>
  );
}
