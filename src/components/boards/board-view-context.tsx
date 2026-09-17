"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  applyViewToItems,
  visibleColumnsForView,
} from "@/lib/views/apply";
import { readBoardViewSession, writeBoardViewSession } from "@/lib/views/session";
import {
  boardDisplayPath,
  emptyViewConfig,
  parseViewConfig,
  type BoardDisplay,
  type ViewConfig,
} from "@/lib/views/config";
import type { ItemWithCells } from "@/types/app.types";
import { getColumnRestrictionsAction } from "@/lib/actions/permissions";
import { columnAccess } from "@/lib/permissions/columns";
import { boardLooksLikeSoftwareSupport } from "@/lib/support/software-ticket";
import type { BoardColumn, BoardGroup, BoardView, ColumnRestriction, Profile, WorkspaceMembership } from "@/types/database.types";

interface BoardViewContextValue {
  boardId: string;
  workspaceId: string;
  boardName: string;
  display: BoardDisplay;
  columns: BoardColumn[];
  groups: BoardGroup[];
  members: Profile[];
  workspaceRole: WorkspaceMembership["role"] | null;
  views: BoardView[];
  config: ViewConfig;
  currentView: BoardView | null;
  visibleItems: ItemWithCells[];
  visibleColumns: BoardColumn[];
  setConfig: (config: ViewConfig) => void;
  setCurrentView: (view: BoardView | null) => void;
  refreshViews: () => void;
  addItemNonce: number;
  requestAddItem: () => void;
  columnRestrictions: ColumnRestriction[];
  canEditColumn: (columnId: string) => boolean;
  opensSupportTicket: boolean;
}

const BoardViewContext = createContext<BoardViewContextValue | null>(null);

interface BoardViewProviderProps {
  boardId: string;
  workspaceId: string;
  boardName: string;
  display: BoardDisplay;
  columns: BoardColumn[];
  groups?: BoardGroup[];
  items: ItemWithCells[];
  views: BoardView[];
  members?: Profile[];
  workspaceRole?: WorkspaceMembership["role"] | null;
  children: React.ReactNode;
}

export function BoardViewProvider({
  boardId,
  workspaceId,
  boardName,
  display,
  columns,
  groups = [],
  items,
  views,
  members = [],
  workspaceRole = null,
  children,
}: BoardViewProviderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [config, setConfigState] = useState<ViewConfig>(() => emptyViewConfig(display));
  const [currentViewId, setCurrentViewId] = useState<string | null>(null);
  const [addItemNonce, setAddItemNonce] = useState(0);
  const [columnRestrictions, setColumnRestrictions] = useState<ColumnRestriction[]>([]);
  const viewsRef = useRef(views);
  const requestedViewId = searchParams.get("view");

  useEffect(() => {
    viewsRef.current = views;
  }, [views]);

  useEffect(() => {
    const session = readBoardViewSession(boardId, display);
    const requested = requestedViewId
      ? viewsRef.current.find((view) => view.id === requestedViewId)
      : null;

    if (requested) {
      const nextConfig = { ...parseViewConfig(requested.config), display };
      setConfigState(nextConfig);
      setCurrentViewId(requested.id);
      writeBoardViewSession(boardId, { viewId: requested.id, config: nextConfig });
      const savedDisplay = requestedConfigDisplay(requested);
      if (savedDisplay && savedDisplay !== display) {
        router.replace(`${boardDisplayPath(workspaceId, boardId, savedDisplay)}?view=${requested.id}`);
      }
      return;
    }

    setConfigState({ ...session.config, display });
    setCurrentViewId(session.viewId);
  }, [boardId, display, requestedViewId, workspaceId, router]);

  useEffect(() => {
    void getColumnRestrictionsAction(boardId).then(setColumnRestrictions);
  }, [boardId]);

  const setConfig = useCallback(
    (next: ViewConfig) => {
      const withDisplay = { ...next, display };
      setConfigState(withDisplay);
      writeBoardViewSession(boardId, { viewId: currentViewId, config: withDisplay });
    },
    [boardId, currentViewId, display]
  );

  const setCurrentView = useCallback(
    (view: BoardView | null) => {
      if (!view) {
        const next = emptyViewConfig(display);
        setCurrentViewId(null);
        setConfigState(next);
        writeBoardViewSession(boardId, { viewId: null, config: next });
        return;
      }

      const nextConfig = { ...parseViewConfig(view.config), display };
      setCurrentViewId(view.id);
      setConfigState(nextConfig);
      writeBoardViewSession(boardId, { viewId: view.id, config: nextConfig });

      const savedDisplay = requestedConfigDisplay(view);
      if (savedDisplay && savedDisplay !== display) {
        router.push(`${boardDisplayPath(workspaceId, boardId, savedDisplay)}?view=${view.id}`);
      }
    },
    [boardId, display, router, workspaceId]
  );

  const refreshViews = useCallback(() => {
    router.refresh();
  }, [router]);

  const requestAddItem = useCallback(() => {
    setAddItemNonce((value) => value + 1);
  }, []);

  const opensSupportTicket = boardLooksLikeSoftwareSupport({
    columnKeys: columns.map((column) => column.key),
  });
  const currentView = views.find((view) => view.id === currentViewId) ?? null;
  const visibleItems = useMemo(
    () => applyViewToItems(items, config, columns),
    [items, config, columns]
  );
  const visibleColumns = useMemo(() => {
    const role = workspaceRole ?? "viewer";
    return visibleColumnsForView(columns, config).filter(
      (column) => columnAccess(role, column.id, columnRestrictions).canView
    );
  }, [columns, config, workspaceRole, columnRestrictions]);

  const canEditColumn = useCallback(
    (columnId: string) => {
      if (!workspaceRole) return false;
      return columnAccess(workspaceRole, columnId, columnRestrictions).canEdit;
    },
    [workspaceRole, columnRestrictions]
  );

  const value = useMemo(
    () => ({
      boardId,
      workspaceId,
      boardName,
      display,
      columns,
      groups,
      members,
      workspaceRole,
      views,
      config,
      currentView,
      visibleItems,
      visibleColumns,
      setConfig,
      setCurrentView,
      refreshViews,
      addItemNonce,
      requestAddItem,
      columnRestrictions,
      canEditColumn,
      opensSupportTicket,
    }),
    [
      boardId,
      workspaceId,
      boardName,
      display,
      columns,
      groups,
      members,
      workspaceRole,
      views,
      config,
      currentView,
      visibleItems,
      visibleColumns,
      setConfig,
      setCurrentView,
      refreshViews,
      addItemNonce,
      requestAddItem,
      columnRestrictions,
      canEditColumn,
      opensSupportTicket,
    ]
  );

  return <BoardViewContext.Provider value={value}>{children}</BoardViewContext.Provider>;
}

export function useBoardView() {
  const context = useContext(BoardViewContext);
  if (!context) {
    throw new Error("useBoardView must be used within BoardViewProvider");
  }
  return context;
}

function requestedConfigDisplay(view: BoardView): BoardDisplay | undefined {
  return parseViewConfig(view.config).display;
}
