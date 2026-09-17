"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Folder,
  GripVertical,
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
  reorderWorkspaceBoardsAction,
  toggleBoardFavoriteAction,
} from "@/lib/actions/boards";
import {
  applySiblingBoardOrder,
  favoriteBoards,
  filterNavTree,
  moveIdInOrder,
  sameNavFolder,
  type NavBoard,
  type NavFolder,
} from "@/lib/nav/workspace-tree";
import { boardPath, workspacePath } from "@/lib/nav";
import { useToast } from "@/lib/hooks/use-toast";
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
  DropdownMenuSeparator,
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
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [folders, setFolders] = useState<NavFolder[]>([]);
  const [boards, setBoards] = useState<NavBoard[]>([]);
  const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);
  const canCreate = canCreateBoards(workspaceRole);
  const searching = Boolean(query.trim());
  const canReorder = canCreate && !compact && !searching;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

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
  const boardsRef = useRef(boards);
  boardsRef.current = boards;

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

  const siblingIdsFor = useCallback(
    (folderId: string | null) => {
      if (folderId) {
        return tree.folders.find((group) => group.folder.id === folderId)?.boards.map((board) => board.id) ?? [];
      }
      return tree.unfiled.map((board) => board.id);
    },
    [tree]
  );

  const persistOrder = useCallback(
    async (orderedIds: string[], folderId: string | null, previous: NavBoard[]) => {
      const result = await reorderWorkspaceBoardsAction(workspaceId, orderedIds, folderId);
      if (result.success) return;
      setBoards(previous);
      toast({
        title: result.error || "Could not reorder boards",
        variant: "destructive",
      });
    },
    [toast, workspaceId]
  );

  const applyOrder = useCallback(
    (orderedIds: string[], folderId: string | null) => {
      const previous = boardsRef.current;
      const next = applySiblingBoardOrder(previous, orderedIds, folderId);
      boardsRef.current = next;
      setBoards(next);
      void persistOrder(orderedIds, folderId, previous);
    },
    [persistOrder]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    const activeBoard = boards.find((board) => board.id === activeId);
    const overBoard = boards.find((board) => board.id === overId);
    if (!activeBoard || !overBoard) return;
    if (!sameNavFolder(activeBoard.folder_id, overBoard.folder_id)) return;

    const folderId = activeBoard.folder_id ?? null;
    const siblingIds = siblingIdsFor(folderId);
    const from = siblingIds.indexOf(activeId);
    const to = siblingIds.indexOf(overId);
    if (from < 0 || to < 0 || from === to) return;
    applyOrder(arrayMove(siblingIds, from, to), folderId);
  };

  const moveBoard = (board: NavBoard, delta: -1 | 1) => {
    const folderId = board.folder_id ?? null;
    const nextIds = moveIdInOrder(siblingIdsFor(folderId), board.id, delta);
    if (!nextIds) return;
    applyOrder(nextIds, folderId);
  };

  const renderBoard = (board: NavBoard, options?: { indented?: boolean; siblingIds?: string[] }) => {
    const siblingIds = options?.siblingIds ?? [];
    const sortable = canReorder && siblingIds.length > 1;
    return (
      <BoardRow
        key={board.id}
        workspaceId={workspaceId}
        board={board}
        pathname={pathname}
        indented={options?.indented}
        compact={compact}
        canManage={canCreate}
        reserveHandle={canReorder}
        sortable={sortable}
        canMoveUp={sortable && siblingIds[0] !== board.id}
        canMoveDown={sortable && siblingIds[siblingIds.length - 1] !== board.id}
        onNavigate={onNavigate}
        onFavoriteChange={setFavorite}
        onChanged={() => void refresh()}
        onMoveUp={sortable ? () => moveBoard(board, -1) : undefined}
        onMoveDown={sortable ? () => moveBoard(board, 1) : undefined}
      />
    );
  };

  const boardLists = (
    <>
      {tree.folders.map(({ folder, boards: folderBoards }) => {
        const open = compact || openFolders.has(folder.id) || searching;
        const siblingIds = folderBoards.map((board) => board.id);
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
              (canReorder ? (
                <SortableContext items={siblingIds} strategy={verticalListSortingStrategy}>
                  {folderBoards.map((board) => renderBoard(board, { indented: !compact, siblingIds }))}
                </SortableContext>
              ) : (
                folderBoards.map((board) => renderBoard(board, { indented: !compact, siblingIds }))
              ))}
          </div>
        );
      })}
      {canReorder ? (
        <SortableContext items={tree.unfiled.map((board) => board.id)} strategy={verticalListSortingStrategy}>
          {tree.unfiled.map((board) =>
            renderBoard(board, { siblingIds: tree.unfiled.map((item) => item.id) })
          )}
        </SortableContext>
      ) : (
        tree.unfiled.map((board) =>
          renderBoard(board, { siblingIds: tree.unfiled.map((item) => item.id) })
        )
      )}
    </>
  );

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
                  reserveHandle={canReorder}
                  onNavigate={onNavigate}
                  onFavoriteChange={setFavorite}
                  onChanged={() => void refresh()}
                />
              ))}
            </div>
          )}
          {canReorder ? (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              {boardLists}
            </DndContext>
          ) : (
            boardLists
          )}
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
  reserveHandle,
  sortable,
  canMoveUp,
  canMoveDown,
  onNavigate,
  onFavoriteChange,
  onChanged,
  onMoveUp,
  onMoveDown,
}: {
  workspaceId: string;
  board: NavBoard;
  pathname: string;
  indented?: boolean;
  compact?: boolean;
  canManage?: boolean;
  reserveHandle?: boolean;
  sortable?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onNavigate?: () => void;
  onFavoriteChange: (board: NavBoard, favorite: boolean) => Promise<void>;
  onChanged: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  if (sortable) {
    return (
      <SortableBoardRow
        workspaceId={workspaceId}
        board={board}
        pathname={pathname}
        indented={indented}
        compact={compact}
        canManage={canManage}
        reserveHandle={reserveHandle}
        canMoveUp={canMoveUp}
        canMoveDown={canMoveDown}
        onNavigate={onNavigate}
        onFavoriteChange={onFavoriteChange}
        onChanged={onChanged}
        onMoveUp={onMoveUp}
        onMoveDown={onMoveDown}
      />
    );
  }

  return (
    <BoardRowView
      workspaceId={workspaceId}
      board={board}
      pathname={pathname}
      indented={indented}
      compact={compact}
      canManage={canManage}
      reserveHandle={reserveHandle}
      canMoveUp={canMoveUp}
      canMoveDown={canMoveDown}
      onNavigate={onNavigate}
      onFavoriteChange={onFavoriteChange}
      onChanged={onChanged}
      onMoveUp={onMoveUp}
      onMoveDown={onMoveDown}
    />
  );
}

function SortableBoardRow(
  props: Omit<Parameters<typeof BoardRowView>[0], "handleListeners" | "handleAttributes" | "dragging">
) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.board.id,
  });

  return (
    <BoardRowView
      {...props}
      rowRef={setNodeRef}
      dragging={isDragging}
      handleAttributes={attributes}
      handleListeners={listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    />
  );
}

function BoardRowView({
  workspaceId,
  board,
  pathname,
  indented,
  compact,
  canManage,
  reserveHandle,
  canMoveUp,
  canMoveDown,
  dragging,
  rowRef,
  style,
  handleAttributes,
  handleListeners,
  onNavigate,
  onFavoriteChange,
  onChanged,
  onMoveUp,
  onMoveDown,
}: {
  workspaceId: string;
  board: NavBoard;
  pathname: string;
  indented?: boolean;
  compact?: boolean;
  canManage?: boolean;
  reserveHandle?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  dragging?: boolean;
  rowRef?: (node: HTMLElement | null) => void;
  style?: CSSProperties;
  handleAttributes?: DraggableAttributes;
  handleListeners?: DraggableSyntheticListeners;
  onNavigate?: () => void;
  onFavoriteChange: (board: NavBoard, favorite: boolean) => Promise<void>;
  onChanged: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}) {
  const href = boardPath(workspaceId, board.id);
  const active = pathname === href || pathname.startsWith(`${href}/`);
  const showHandle = Boolean(reserveHandle && !compact);

  return (
    <div
      ref={rowRef}
      style={style}
      className={cn(
        "group/board relative flex min-h-10 items-center rounded-md lg:min-h-8",
        indented && !compact && "pl-6",
        compact && "justify-center",
        dragging && "z-10 opacity-60",
        active
          ? "bg-primary/12 font-medium text-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
      )}
    >
      {showHandle && handleListeners ? (
        <button
          type="button"
          className="absolute left-0.5 flex h-6 w-6 touch-none items-center justify-center rounded-sm text-muted-foreground opacity-40 hover:bg-background/80 hover:text-foreground group-hover/board:opacity-100 [@media(hover:none)]:opacity-100"
          aria-label={`Reorder ${board.name}`}
          {...handleAttributes}
          {...handleListeners}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      ) : null}
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        aria-label={board.name}
        title={board.name}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-sm",
          !compact && "pr-14",
          showHandle && "pl-6",
          handleListeners && "cursor-grab",
          dragging && "cursor-grabbing",
          compact && "justify-center px-0"
        )}
        {...handleListeners}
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
              {canManage && onMoveUp && (
                <DropdownMenuItem disabled={!canMoveUp} onClick={onMoveUp}>
                  <ArrowUp className="mr-2 h-3.5 w-3.5" />
                  Move up
                </DropdownMenuItem>
              )}
              {canManage && onMoveDown && (
                <DropdownMenuItem disabled={!canMoveDown} onClick={onMoveDown}>
                  <ArrowDown className="mr-2 h-3.5 w-3.5" />
                  Move down
                </DropdownMenuItem>
              )}
              {canManage && (
                <>
                  <DropdownMenuSeparator />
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
