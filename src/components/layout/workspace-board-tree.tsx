"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Search,
  Star,
} from "lucide-react";
import {
  deleteBoard,
  duplicateBoardAction,
  listWorkspaceNavAction,
  toggleBoardFavoriteAction,
} from "@/lib/actions/boards";
import {
  favoriteBoards,
  filterNavTree,
  type NavBoard,
  type NavFolder,
} from "@/lib/nav/workspace-tree";
import { boardPath, workspacePath } from "@/lib/nav";
import { canCreateBoards } from "@/lib/utils/permissions";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreateBoardDialog } from "@/components/boards/create-board-dialog";
import { CreateFolderDialog } from "@/components/boards/create-folder-dialog";
import { BoardGlyph } from "@/components/boards/board-appearance-fields";
import { LearnSpot } from "@/components/learn/LearnSpot";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { WorkspaceMembership } from "@/types/database.types";

interface WorkspaceBoardTreeProps {
  workspaceId: string;
  workspaceRole: WorkspaceMembership["role"] | null;
  onNavigate?: () => void;
  compact?: boolean;
}

export function WorkspaceBoardTree({
  workspaceId,
  workspaceRole,
  onNavigate,
  compact = false,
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
    let cancelled = false;
    void listWorkspaceNavAction(workspaceId).then((data) => {
      if (cancelled) return;
      setFolders(data.folders);
      setBoards(data.boards);
      setOpenFolders((current) => {
        if (current.size > 0) return current;
        return new Set(data.folders.map((folder) => folder.id));
      });
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const tree = useMemo(() => filterNavTree(folders, boards, query), [folders, boards, query]);
  const favorites = useMemo(() => favoriteBoards(boards), [boards]);

  const toggleFolder = (folderId: string) => {
    setOpenFolders((current) => {
      const next = new Set(current);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const setFavorite = async (board: NavBoard, next: boolean) => {
    setBoards((current) =>
      current.map((item) => (item.id === board.id ? { ...item, isFavorite: next } : item))
    );
    const result = await toggleBoardFavoriteAction(workspaceId, board.id, next);
    if (!result.success) {
      setBoards((current) =>
        current.map((item) =>
          item.id === board.id ? { ...item, isFavorite: board.isFavorite } : item
        )
      );
    }
  };

  return (
    <div className="space-y-2">
      <div className={cn("flex items-center justify-between gap-1", compact ? "px-0" : "px-1")}>
        <LearnSpot id="nav.boards" className="min-w-0 flex-1">
          <Link
            href={workspacePath(workspaceId, "boards")}
            onClick={onNavigate}
            data-tour="nav-boards"
            className={cn(
              "flex items-center gap-2 rounded-md py-1.5 text-xs font-semibold uppercase tracking-wider",
              compact ? "justify-center px-0" : "px-2",
              pathname === workspacePath(workspaceId, "boards")
                ? "text-foreground"
                : "text-foreground/65 hover:text-foreground"
            )}
            aria-label="Boards"
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
            {!compact && "Boards"}
          </Link>
        </LearnSpot>
        {canCreate && !compact && (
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

      {!compact && (
        <div className="relative px-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search boards"
            className="h-9 border-0 bg-muted/50 pl-8 text-xs shadow-none lg:h-7"
          />
        </div>
      )}

      {!loaded ? (
        <p className="px-3 py-2 text-xs text-muted-foreground">{compact ? "…" : "Loading boards…"}</p>
      ) : boards.length === 0 && folders.length === 0 ? (
        !compact && (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            No boards yet.{canCreate ? " Add one to start." : ""}
          </p>
        )
      ) : (
        <nav className="space-y-1" aria-label="Workspace boards">
          {favorites.length > 0 && (
            <div id="nav-favorites" className="space-y-0.5">
              {!compact && (
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-foreground/65">
                  Favorites
                </p>
              )}
              {favorites.map((board) => (
                <BoardRow
                  key={`fav-${board.id}`}
                  workspaceId={workspaceId}
                  board={board}
                  pathname={pathname}
                  compact={compact}
                  canManage={canCreate}
                  onNavigate={onNavigate}
                  onFavoriteChange={setFavorite}
                  onChanged={() => void refresh()}
                />
              ))}
            </div>
          )}
          {tree.folders.map(({ folder, boards: folderBoards }) => {
            const open = compact || openFolders.has(folder.id) || Boolean(query.trim());
            return (
              <div key={folder.id}>
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.id)}
                  className={cn(
                    "flex w-full items-center gap-1.5 rounded-md py-1.5 text-left text-sm text-muted-foreground hover:text-foreground",
                    compact ? "justify-center px-0" : "px-2"
                  )}
                  aria-label={folder.name}
                >
                  {!compact &&
                    (open ? (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
                    ))}
                  <Folder className="h-3.5 w-3.5 shrink-0" />
                  {!compact && <span className="truncate">{folder.name}</span>}
                  {!compact && <span className="ml-auto text-[10px]">{folderBoards.length}</span>}
                </button>
                {open &&
                  folderBoards.map((board) => (
                    <BoardRow
                      key={board.id}
                      workspaceId={workspaceId}
                      board={board}
                      pathname={pathname}
                      indented={!compact}
                      compact={compact}
                      canManage={canCreate}
                      onNavigate={onNavigate}
                      onFavoriteChange={setFavorite}
                      onChanged={() => void refresh()}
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
              compact={compact}
              canManage={canCreate}
              onNavigate={onNavigate}
              onFavoriteChange={setFavorite}
              onChanged={() => void refresh()}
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
  compact,
  canManage,
  onNavigate,
  onFavoriteChange,
  onChanged,
}: {
  workspaceId: string;
  board: NavBoard;
  pathname: string;
  indented?: boolean;
  compact?: boolean;
  canManage?: boolean;
  onNavigate?: () => void;
  onFavoriteChange: (board: NavBoard, favorite: boolean) => Promise<void>;
  onChanged: () => void;
}) {
  const href = boardPath(workspaceId, board.id);
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div
      className={cn(
        "group/board relative flex min-h-10 items-center rounded-md lg:min-h-8",
        indented && !compact && "pl-6",
        compact && "justify-center",
        active
          ? "bg-primary/12 font-medium text-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        aria-label={board.name}
        title={board.name}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-sm",
          !compact && "pr-14",
          compact && "justify-center px-0"
        )}
      >
        <BoardGlyph color={board.color} icon={board.icon} size="sm" />
        {!compact && <span className="truncate">{board.name}</span>}
      </Link>
      {!compact && (
        <div className="absolute right-1 flex items-center opacity-0 group-hover/board:opacity-100 [@media(hover:none)]:opacity-100">
          <button
            type="button"
            className="flex h-6 w-6 items-center justify-center rounded-sm hover:bg-background/80"
            aria-label={board.isFavorite ? "Remove favorite" : "Add favorite"}
            onClick={() => void onFavoriteChange(board, !board.isFavorite)}
          >
            <Star
              className={cn(
                "h-3.5 w-3.5",
                board.isFavorite && "fill-primary text-primary"
              )}
            />
          </button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex h-6 w-6 items-center justify-center rounded-sm hover:bg-background/80"
                aria-label={`${board.name} actions`}
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem onClick={() => void onFavoriteChange(board, !board.isFavorite)}>
                {board.isFavorite ? "Unfavorite" : "Favorite"}
              </DropdownMenuItem>
              {canManage && (
                <>
                  <DropdownMenuItem
                    onClick={async () => {
                      await duplicateBoardAction(board.id, true);
                      onChanged();
                    }}
                  >
                    Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={async () => {
                      if (!window.confirm(`Delete “${board.name}”?`)) return;
                      await deleteBoard(board.id);
                      onChanged();
                    }}
                  >
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}
