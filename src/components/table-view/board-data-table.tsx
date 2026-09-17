"use client";

import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Plus, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { TableRow } from "./table-row";
import { GroupHeader } from "./group-header";
import { GroupFooter } from "./group-footer";
import { ColumnHeader } from "./column-header";
import { ColumnResizeHandle } from "./column-resize-handle";
import { AddColumnDialog } from "./add-column-dialog";
import { BulkActionToolbar } from "./bulk-action-toolbar";
import { ItemDrawer } from "@/components/items/item-drawer";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { convertSubitemToItem, createItem, createSubitem } from "@/lib/actions/items";
import { reorderBoardColumns, updateGroup } from "@/lib/actions/boards";
import { toast } from "@/lib/hooks/use-toast";
import { canEditItems } from "@/lib/utils/permissions";
import { cn } from "@/lib/utils/cn";
import { useIsCompact } from "@/providers/mobile-provider";
import { useBoardView } from "@/components/boards/board-view-context";
import { ITEM_WIDTH_KEY } from "@/lib/views/config";
import {
  clampColumnWidth,
  pinnedColumnOffsets,
  resolveColumnWidth,
  splitPinnedColumns,
  tableGridMinWidth,
} from "@/lib/views/column-widths";
import { BOARD_HEADER_HEIGHT, BOARD_ROW_HEIGHT, groupRailStyle } from "@/lib/views/board-density";
import { groupItemsForView, type DisplayGroup } from "@/lib/views/group-by";
import type { BoardWithGroups, ItemWithCells } from "@/types/app.types";
import type { BoardColumn, Profile, WorkspaceMembership } from "@/types/database.types";

interface BoardDataTableProps {
  board: BoardWithGroups;
  items: ItemWithCells[];
  members: Profile[];
  workspaceRole: WorkspaceMembership["role"];
  displayColumns?: BoardColumn[];
}

const VIRTUALIZATION_THRESHOLD = 50;
const ROW_HEIGHT = BOARD_ROW_HEIGHT;

type VirtualRow =
  | { type: "group-header"; group: DisplayGroup }
  | { type: "item"; item: ItemWithCells; isExpanded: boolean; groupColor: string | null }
  | { type: "subitem"; item: ItemWithCells; parentId: string; groupColor: string | null }
  | { type: "add-subitem"; parentId: string; groupColor: string | null }
  | { type: "add-item"; groupId: string; groupColor: string | null }
  | { type: "group-footer"; group: DisplayGroup };

export function BoardDataTable({
  board,
  items,
  members,
  workspaceRole,
  displayColumns,
}: BoardDataTableProps) {
  const columns = displayColumns ?? board.columns;
  const router = useRouter();
  const isMobile = useIsCompact();
  const { config, setConfig, addItemNonce, opensSupportTicket } = useBoardView();
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [subitemsByParent, setSubitemsByParent] = useState<Record<string, ItemWithCells[]>>({});
  const [newItemName, setNewItemName] = useState<Record<string, string>>({});
  const [isAddingItem, setIsAddingItem] = useState<Record<string, boolean>>({});
  const [newSubitemName, setNewSubitemName] = useState<Record<string, string>>({});
  const [isAddingSubitem, setIsAddingSubitem] = useState<Record<string, boolean>>({});
  const addSubitemRef = useRef<HTMLInputElement | null>(null);
  const [focusSubitemParentId, setFocusSubitemParentId] = useState<string | null>(null);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const [draftWidths, setDraftWidths] = useState<Record<string, number>>({});
  const [dragColumnId, setDragColumnId] = useState<string | null>(null);
  const [dragGroupId, setDragGroupId] = useState<string | null>(null);
  const parentRef = useRef<HTMLDivElement>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);

  const canEdit = canEditItems(workspaceRole);
  const collapsedGroups = useMemo(
    () => new Set(config.collapsedGroupIds ?? []),
    [config.collapsedGroupIds]
  );

  const widthMap = useMemo(
    () => ({ ...(config.columnWidths ?? {}), ...draftWidths }),
    [config.columnWidths, draftWidths]
  );

  const itemWidth = resolveColumnWidth(ITEM_WIDTH_KEY, ITEM_WIDTH_KEY, widthMap);
  const displayItemWidth = isMobile ? Math.min(itemWidth, 192) : itemWidth;
  const resolvedWidths = useMemo(() => {
    const next: Record<string, number> = {};
    for (const column of columns) {
      next[column.id] = resolveColumnWidth(column.id, column.type, widthMap);
    }
    return next;
  }, [columns, widthMap]);

  const { pinned: pinnedColumns, rest: unpinnedColumns } = useMemo(
    () => splitPinnedColumns(columns, config.pinnedColumns ?? []),
    [columns, config.pinnedColumns]
  );
  const orderedColumns = useMemo(
    () => [...pinnedColumns, ...unpinnedColumns],
    [pinnedColumns, unpinnedColumns]
  );
  const pinOffsets = useMemo(
    () => pinnedColumnOffsets(pinnedColumns, resolvedWidths, displayItemWidth),
    [pinnedColumns, resolvedWidths, displayItemWidth]
  );
  const gridMinWidth = useMemo(
    () =>
      tableGridMinWidth(
        displayItemWidth,
        orderedColumns.map((column) => resolvedWidths[column.id]),
        canEdit
      ),
    [canEdit, displayItemWidth, orderedColumns, resolvedWidths]
  );

  const displayGroups = useMemo(
    () => groupItemsForView(items, board.groups, columns, members, config.groupByColumnId),
    [items, board.groups, columns, members, config.groupByColumnId]
  );
  const firstAddGroupId = useMemo(() => {
    const first = displayGroups.find(
      (group) => group.sourceGroupId && !collapsedGroups.has(group.id)
    );
    return first?.sourceGroupId ?? null;
  }, [displayGroups, collapsedGroups]);

  const openItem =
    items.find((item) => item.id === openItemId) ??
    Object.values(subitemsByParent)
      .flat()
      .find((item) => item.id === openItemId);

  const toggleItemSelection = useCallback((itemId: string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  }, []);

  const selectAllItems = useCallback(() => {
    setSelectedItems(new Set(items.map((item) => item.id)));
  }, [items]);

  const clearSelection = useCallback(() => {
    setSelectedItems(new Set());
  }, []);

  const handleBulkActionComplete = useCallback(() => {
    router.refresh();
    clearSelection();
  }, [router, clearSelection]);

  const virtualRows = useMemo((): VirtualRow[] => {
    const rows: VirtualRow[] = [];
    const virtualGrouping = Boolean(config.groupByColumnId);

    for (const group of displayGroups) {
      const isCollapsed = collapsedGroups.has(group.id);
      rows.push({ type: "group-header", group });

      if (!isCollapsed) {
        for (const item of group.items) {
          const isExpanded = expandedItems.has(item.id);
          rows.push({ type: "item", item, isExpanded, groupColor: group.color });
          if (isExpanded) {
            for (const subitem of subitemsByParent[item.id] ?? []) {
              rows.push({
                type: "subitem",
                item: subitem,
                parentId: item.id,
                groupColor: group.color,
              });
            }
            if (canEdit) {
              rows.push({
                type: "add-subitem",
                parentId: item.id,
                groupColor: group.color,
              });
            }
          }
        }
        if (canEdit && !virtualGrouping && group.sourceGroupId) {
          rows.push({
            type: "add-item",
            groupId: group.sourceGroupId,
            groupColor: group.color,
          });
        }
        rows.push({ type: "group-footer", group });
      }
    }

    return rows;
  }, [
    displayGroups,
    collapsedGroups,
    canEdit,
    expandedItems,
    subitemsByParent,
    config.groupByColumnId,
  ]);

  const shouldVirtualize = virtualRows.length > VIRTUALIZATION_THRESHOLD;
  const rowVirtualizer = useVirtualizer({
    count: virtualRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) => (virtualRows[index]?.type === "group-footer" ? 28 : ROW_HEIGHT),
    overscan: 10,
    enabled: shouldVirtualize,
  });

  const toggleGroup = useCallback(
    (groupId: string) => {
      const next = new Set(collapsedGroups);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      setConfig({ ...config, collapsedGroupIds: Array.from(next) });
    },
    [collapsedGroups, config, setConfig]
  );

  const commitWidth = useCallback(
    (columnId: string, type: Parameters<typeof clampColumnWidth>[1], raw: number) => {
      const next = clampColumnWidth(raw, type);
      setDraftWidths((prev) => {
        const copy = { ...prev };
        delete copy[columnId];
        return copy;
      });
      setConfig({
        ...config,
        columnWidths: { ...(config.columnWidths ?? {}), [columnId]: next },
      });
    },
    [config, setConfig]
  );

  const togglePin = useCallback(
    async (columnId: string) => {
      const pinned = new Set(config.pinnedColumns ?? []);
      if (pinned.has(columnId)) pinned.delete(columnId);
      else pinned.add(columnId);
      const current =
        config.columnOrder.length > 0 ? [...config.columnOrder] : columns.map((column) => column.id);
      const nextOrder = [
        ...current.filter((id) => pinned.has(id)),
        ...current.filter((id) => !pinned.has(id)),
      ];
      setConfig({
        ...config,
        pinnedColumns: Array.from(pinned),
        columnOrder: nextOrder,
      });
      await reorderBoardColumns(board.id, nextOrder);
      router.refresh();
    },
    [board.id, columns, config, router, setConfig]
  );

  const dropColumn = useCallback(
    async (targetId: string) => {
      if (!dragColumnId || dragColumnId === targetId) {
        setDragColumnId(null);
        return;
      }
      const current = orderedColumns.map((column) => column.id);
      const from = current.indexOf(dragColumnId);
      const to = current.indexOf(targetId);
      if (from === -1 || to === -1) {
        setDragColumnId(null);
        return;
      }
      current.splice(from, 1);
      current.splice(to, 0, dragColumnId);
      setConfig({ ...config, columnOrder: current });
      await reorderBoardColumns(board.id, current);
      router.refresh();
      setDragColumnId(null);
    },
    [board.id, config, dragColumnId, orderedColumns, router, setConfig]
  );

  const dropGroup = useCallback(
    async (targetId: string) => {
      if (!dragGroupId || dragGroupId === targetId) {
        setDragGroupId(null);
        return;
      }
      const current = board.groups.map((group) => group.id);
      const from = current.indexOf(dragGroupId);
      const to = current.indexOf(targetId);
      if (from === -1 || to === -1) {
        setDragGroupId(null);
        return;
      }
      current.splice(from, 1);
      current.splice(to, 0, dragGroupId);
      for (let index = 0; index < current.length; index += 1) {
        await updateGroup(current[index], { position: index });
      }
      setDragGroupId(null);
      router.refresh();
    },
    [board.groups, dragGroupId, router]
  );

  const moveStoredGroup = useCallback(
    async (groupId: string, direction: "up" | "down") => {
      const groups = board.groups;
      const index = groups.findIndex((group) => group.id === groupId);
      const swap = direction === "up" ? index - 1 : index + 1;
      if (index < 0 || swap < 0 || swap >= groups.length) return;
      const current = groups[index];
      const other = groups[swap];
      await updateGroup(current.id, { position: other.position });
      await updateGroup(other.id, { position: current.position });
      router.refresh();
    },
    [board.groups, router]
  );

  const loadSubitems = useCallback(async (itemId: string) => {
    const response = await fetch(`/api/items/${itemId}/subitems`);
    if (!response.ok) return;
    const data = await response.json();
    setSubitemsByParent((prev) => ({
      ...prev,
      [itemId]: data.subitems || [],
    }));
  }, []);

  const toggleItemExpanded = useCallback(
    async (itemId: string) => {
      const isCurrentlyExpanded = expandedItems.has(itemId);
      setExpandedItems((prev) => {
        const next = new Set(prev);
        if (next.has(itemId)) next.delete(itemId);
        else next.add(itemId);
        return next;
      });

      if (!isCurrentlyExpanded && !subitemsByParent[itemId]) {
        await loadSubitems(itemId);
      }
    },
    [expandedItems, loadSubitems, subitemsByParent]
  );

  const openSubitems = useCallback(
    async (itemId: string) => {
      setExpandedItems((prev) => new Set(prev).add(itemId));
      if (!subitemsByParent[itemId]) {
        await loadSubitems(itemId);
      }
      setFocusSubitemParentId(itemId);
    },
    [loadSubitems, subitemsByParent]
  );

  useEffect(() => {
    if (!focusSubitemParentId) return;
    const timer = window.setTimeout(() => addSubitemRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [focusSubitemParentId, virtualRows.length]);

  const handleAddItem = async (groupId: string) => {
    const name = newItemName[groupId]?.trim();
    if (!name) return;

    setIsAddingItem((prev) => ({ ...prev, [groupId]: true }));
    const formData = new FormData();
    formData.append("boardId", board.id);
    formData.append("groupId", groupId);
    formData.append("name", name);

    try {
      const result = await createItem(formData);
      if (!result.success) {
        toast({
          title: "Could not add item",
          description: result.error,
          variant: "destructive",
        });
        return;
      }
      setNewItemName((prev) => ({ ...prev, [groupId]: "" }));
      router.refresh();
    } finally {
      setIsAddingItem((prev) => ({ ...prev, [groupId]: false }));
    }
  };

  const handleAddSubitem = async (parentId: string) => {
    const name = newSubitemName[parentId]?.trim();
    if (!name) return;

    setIsAddingSubitem((prev) => ({ ...prev, [parentId]: true }));
    try {
      const result = await createSubitem(parentId, name);
      if (!result.success) {
        toast({
          title: "Could not add subitem",
          description: result.error,
          variant: "destructive",
        });
        return;
      }
      setNewSubitemName((prev) => ({ ...prev, [parentId]: "" }));
      await loadSubitems(parentId);
      router.refresh();
    } finally {
      setIsAddingSubitem((prev) => ({ ...prev, [parentId]: false }));
    }
  };

  const handleConvertSubitem = async (itemId: string, parentId: string) => {
    const result = await convertSubitemToItem(itemId);
    if (!result.success) {
      toast({
        title: "Could not convert subitem",
        description: result.error,
        variant: "destructive",
      });
      return;
    }
    setSubitemsByParent((prev) => ({
      ...prev,
      [parentId]: (prev[parentId] || []).filter((entry) => entry.id !== itemId),
    }));
    router.refresh();
  };

  useEffect(() => {
    if (!addItemNonce) return;
    if (config.groupByColumnId) {
      toast({
        title: "Switch Group by to Groups to add an item",
      });
      return;
    }
    const first = displayGroups.find((group) => group.sourceGroupId);
    if (!first) return;
    if (collapsedGroups.has(first.id)) {
      const next = (config.collapsedGroupIds ?? []).filter((id) => id !== first.id);
      setConfig({ ...config, collapsedGroupIds: next });
    }
    const timer = window.setTimeout(() => {
      addInputRef.current?.scrollIntoView({ block: "nearest" });
      addInputRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(timer);
    // Only react to the toolbar New item click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addItemNonce]);

  const renderRow = (row: VirtualRow, style?: React.CSSProperties) => {
    switch (row.type) {
      case "group-header":
        return (
          <div
            key={`group-${row.group.id}`}
            className="flex items-stretch border-b bg-card hover:bg-muted/40 transition-colors"
            style={{ ...style, minWidth: gridMinWidth, ...groupRailStyle(row.group.color) }}
            draggable={canEdit && !row.group.isVirtual}
            onDragStart={(event) => {
              if ((event.target as HTMLElement).closest("button")) {
                event.preventDefault();
                return;
              }
              if (row.group.sourceGroupId) setDragGroupId(row.group.sourceGroupId);
            }}
            onDragOver={(event) => {
              if (canEdit && !row.group.isVirtual) event.preventDefault();
            }}
            onDrop={() => {
              if (row.group.sourceGroupId) void dropGroup(row.group.sourceGroupId);
            }}
          >
            <div className="sticky left-0 z-10 flex w-12 shrink-0 items-center justify-center bg-card">
              <button
                type="button"
                onClick={() => toggleGroup(row.group.id)}
                className="flex h-8 w-8 items-center justify-center"
                aria-label={collapsedGroups.has(row.group.id) ? "Expand group" : "Collapse group"}
              >
                {collapsedGroups.has(row.group.id) ? (
                  <ChevronRight className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
            </div>
            <div
              className="sticky left-12 z-10 flex shrink-0 items-center border-r bg-card px-4 py-2"
              style={{ width: displayItemWidth }}
            >
              <GroupHeader
                groupId={row.group.sourceGroupId || row.group.id}
                name={row.group.name}
                color={row.group.color}
                itemCount={row.group.items.length}
                canEdit={canEdit}
                boardId={board.id}
                nextPosition={board.groups.length}
                isVirtual={row.group.isVirtual}
                onMove={
                  row.group.sourceGroupId
                    ? (direction) => moveStoredGroup(row.group.sourceGroupId as string, direction)
                    : undefined
                }
              />
            </div>
            {orderedColumns.map((column) => (
              <div
                key={column.id}
                className={cn("shrink-0 border-r", pinOffsets[column.id] != null && "sticky z-10 bg-card")}
                style={{
                  width: resolvedWidths[column.id],
                  ...(pinOffsets[column.id] != null ? { left: pinOffsets[column.id] } : {}),
                }}
              />
            ))}
            {canEdit && <div className="w-12 shrink-0" />}
          </div>
        );

      case "item": {
        const hasSubitems =
          (row.item.subitemCount || 0) > 0 || (subitemsByParent[row.item.id]?.length || 0) > 0;
        return (
          <div key={row.item.id} style={style}>
            <TableRow
              item={row.item}
              columns={orderedColumns}
              members={members}
              canEdit={canEdit}
              onItemClick={setOpenItemId}
              isExpanded={row.isExpanded}
              hasSubitems={hasSubitems}
              onToggleExpand={() => toggleItemExpanded(row.item.id)}
              onAddSubitem={canEdit ? () => void openSubitems(row.item.id) : undefined}
              isSelected={selectedItems.has(row.item.id)}
              onSelectionChange={canEdit ? toggleItemSelection : undefined}
              itemWidth={displayItemWidth}
              columnWidths={resolvedWidths}
              groupColor={row.groupColor}
              workspaceId={board.workspace_id}
              pinOffsets={pinOffsets}
            />
          </div>
        );
      }

      case "subitem":
        return (
          <div key={row.item.id} style={style}>
            <TableRow
              item={row.item}
              columns={orderedColumns}
              members={members}
              canEdit={canEdit}
              onItemClick={setOpenItemId}
              isSubitem
              onConvertToItem={
                canEdit ? () => void handleConvertSubitem(row.item.id, row.parentId) : undefined
              }
              itemWidth={displayItemWidth}
              columnWidths={resolvedWidths}
              groupColor={row.groupColor}
              workspaceId={board.workspace_id}
              pinOffsets={pinOffsets}
            />
          </div>
        );

      case "add-subitem":
        return (
          <div
            key={`add-subitem-${row.parentId}`}
            className="flex border-b bg-muted/10 hover:bg-muted/15 transition-colors"
            style={{ ...style, minWidth: gridMinWidth, ...groupRailStyle(row.groupColor) }}
          >
            <div className="w-12 shrink-0 sticky left-0 bg-card" />
            <div
              className="shrink-0 px-4 py-2 border-r sticky left-12 bg-card pl-8"
              style={{ width: displayItemWidth }}
            >
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleAddSubitem(row.parentId);
                }}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input
                  ref={focusSubitemParentId === row.parentId ? addSubitemRef : undefined}
                  placeholder="Add subitem..."
                  value={newSubitemName[row.parentId] || ""}
                  onChange={(event) =>
                    setNewSubitemName((prev) => ({
                      ...prev,
                      [row.parentId]: event.target.value,
                    }))
                  }
                  disabled={isAddingSubitem[row.parentId]}
                  className="h-7 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-0"
                />
                {newSubitemName[row.parentId]?.trim() && (
                  <Button
                    type="submit"
                    size="sm"
                    variant="ghost"
                    className="h-7"
                    disabled={isAddingSubitem[row.parentId]}
                  >
                    Add
                  </Button>
                )}
              </form>
            </div>
            {orderedColumns.map((column) => (
              <div
                key={column.id}
                className={cn("shrink-0 border-r", pinOffsets[column.id] != null && "sticky z-10 bg-card")}
                style={{
                  width: resolvedWidths[column.id],
                  ...(pinOffsets[column.id] != null ? { left: pinOffsets[column.id] } : {}),
                }}
              />
            ))}
            {canEdit && <div className="w-12 shrink-0 border-l" />}
          </div>
        );

      case "add-item":
        return (
          <LearnSpot id="boards.add-item" className="block">
          <div
            key={`add-${row.groupId}`}
            data-tour="board-add-item"
            className="flex border-b bg-muted/5 hover:bg-muted/10 transition-colors"
            style={{ ...style, minWidth: gridMinWidth, ...groupRailStyle(row.groupColor) }}
          >
            <div className="w-12 shrink-0 sticky left-0 bg-card" />
            <div className="shrink-0 px-4 py-2 border-r sticky left-12 bg-card" style={{ width: displayItemWidth }}>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  handleAddItem(row.groupId);
                }}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input
                  ref={row.groupId === firstAddGroupId ? addInputRef : undefined}
                  placeholder={opensSupportTicket ? "Add new ticket..." : "Add new item..."}
                  value={newItemName[row.groupId] || ""}
                  onChange={(event) =>
                    setNewItemName((prev) => ({
                      ...prev,
                      [row.groupId]: event.target.value,
                    }))
                  }
                  disabled={isAddingItem[row.groupId]}
                  className="h-7 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-0"
                />
                {newItemName[row.groupId]?.trim() && (
                  <Button
                    type="submit"
                    size="sm"
                    variant="ghost"
                    className="h-7"
                    disabled={isAddingItem[row.groupId]}
                  >
                    Add
                  </Button>
                )}
              </form>
            </div>
            {orderedColumns.map((column) => (
              <div
                key={column.id}
                className={cn("shrink-0 border-r", pinOffsets[column.id] != null && "sticky z-10 bg-card")}
                style={{
                  width: resolvedWidths[column.id],
                  ...(pinOffsets[column.id] != null ? { left: pinOffsets[column.id] } : {}),
                }}
              />
            ))}
            {canEdit && <div className="w-12 shrink-0 border-l" />}
          </div>
          </LearnSpot>
        );

      case "group-footer":
        return (
          <div key={`footer-${row.group.id}`} style={style}>
            <GroupFooter
              items={row.group.items}
              columns={orderedColumns}
              itemWidth={displayItemWidth}
              columnWidths={resolvedWidths}
              pinOffsets={pinOffsets}
              canEdit={canEdit}
              groupColor={row.group.color}
            />
          </div>
        );
    }
  };

  const allItemsSelected = items.length > 0 && selectedItems.size === items.length;
  const someItemsSelected = selectedItems.size > 0 && selectedItems.size < items.length;
  const firstAddGroup = displayGroups.find((group) => group.sourceGroupId);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        ref={parentRef}
        className={cn("min-h-0 flex-1 overflow-auto", isMobile && "scroll-smooth-mobile")}
      >
        <div className="min-w-max" style={{ minWidth: gridMinWidth }}>
          <div className="sticky top-0 z-20 flex border-b bg-card" style={{ minHeight: BOARD_HEADER_HEIGHT }}>
            <div className="sticky left-0 z-10 flex w-12 shrink-0 items-center justify-center bg-card">
              {canEdit && (
                <div className="touch-target flex items-center justify-center">
                  <Checkbox
                    checked={allItemsSelected ? true : someItemsSelected ? "indeterminate" : false}
                    onCheckedChange={(checked) => {
                      if (checked) selectAllItems();
                      else clearSelection();
                    }}
                    aria-label="Select all items"
                  />
                </div>
              )}
            </div>
            <div
              className="sticky left-12 z-10 relative shrink-0 border-r bg-card px-4 py-2 text-xs font-medium text-muted-foreground"
              style={{ width: displayItemWidth }}
            >
              Item
              <ColumnResizeHandle
                width={displayItemWidth}
                onResize={(next) =>
                  setDraftWidths((prev) => ({
                    ...prev,
                    [ITEM_WIDTH_KEY]: clampColumnWidth(next, ITEM_WIDTH_KEY),
                  }))
                }
                onResizeEnd={(next) => commitWidth(ITEM_WIDTH_KEY, ITEM_WIDTH_KEY, next)}
              />
            </div>
            {orderedColumns.map((column) => (
              <ColumnHeader
                key={column.id}
                column={column}
                canManage={canEdit}
                width={resolvedWidths[column.id]}
                pinned={(config.pinnedColumns ?? []).includes(column.id)}
                stickyLeft={pinOffsets[column.id]}
                onWidthChange={(next) =>
                  setDraftWidths((prev) => ({
                    ...prev,
                    [column.id]: clampColumnWidth(next, column.type),
                  }))
                }
                onWidthCommit={(next) => commitWidth(column.id, column.type, next)}
                onTogglePin={() => void togglePin(column.id)}
                onDragStart={() => setDragColumnId(column.id)}
                onDrop={() => void dropColumn(column.id)}
              />
            ))}
            {canEdit && (
              <div className="flex w-12 shrink-0 items-center justify-center border-l">
                <AddColumnDialog boardId={board.id} position={board.columns.length} />
              </div>
            )}
          </div>

          {shouldVirtualize ? (
            <div
              style={{
                height: `${rowVirtualizer.getTotalSize()}px`,
                width: "100%",
                position: "relative",
              }}
            >
              {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                const row = virtualRows[virtualItem.index];
                return (
                  <div
                    key={virtualItem.key}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: `${virtualItem.size}px`,
                      transform: `translateY(${virtualItem.start}px)`,
                    }}
                  >
                    {renderRow(row)}
                  </div>
                );
              })}
            </div>
          ) : (
            virtualRows.map((row, index) => (
              <div key={index}>{renderRow(row)}</div>
            ))
          )}
        </div>
      </div>

      {canEdit && (
        <BulkActionToolbar
          selectedIds={selectedItems}
          onClearSelection={clearSelection}
          members={members}
          groups={board.groups}
          columns={columns}
          defaultGroupId={firstAddGroup?.sourceGroupId}
          onActionComplete={handleBulkActionComplete}
        />
      )}

      {openItem && (
        <ItemDrawer
          item={openItem}
          columns={board.columns}
          members={members}
          workspaceId={board.workspace_id}
          onClose={() => setOpenItemId(null)}
          canEdit={canEdit}
        />
      )}
    </div>
  );
}
