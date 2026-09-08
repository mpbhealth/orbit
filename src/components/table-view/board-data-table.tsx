"use client";

import { useState, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Plus, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { TableRow } from "./table-row";
import { GroupHeader } from "./group-header";
import { ColumnHeader } from "./column-header";
import { AddColumnDialog } from "./add-column-dialog";
import { BulkActionToolbar } from "./bulk-action-toolbar";
import { ItemDrawer } from "@/components/items/item-drawer";
import { createItem } from "@/lib/actions/items";
import { toast } from "@/lib/hooks/use-toast";
import { canEditItems } from "@/lib/utils/permissions";
import { cn } from "@/lib/utils/cn";
import { useIsMobile } from "@/providers/mobile-provider";
import type { BoardWithGroups, ItemWithCells } from "@/types/app.types";
import type { BoardColumn, Profile, WorkspaceMembership } from "@/types/database.types";

interface BoardDataTableProps {
  board: BoardWithGroups;
  items: ItemWithCells[];
  members: Profile[];
  workspaceRole: WorkspaceMembership["role"];
  displayColumns?: BoardColumn[];
}

// Threshold for enabling virtualization
const VIRTUALIZATION_THRESHOLD = 50;
const ROW_HEIGHT = 44;

type VirtualRow = 
  | { type: 'group-header'; groupId: string; group: BoardWithGroups['groups'][number]; itemCount: number }
  | { type: 'item'; item: ItemWithCells; isExpanded: boolean }
  | { type: 'subitem'; item: ItemWithCells; parentId: string }
  | { type: 'add-item'; groupId: string };

export function BoardDataTable({
  board,
  items,
  members,
  workspaceRole,
  displayColumns,
}: BoardDataTableProps) {
  const columns = displayColumns ?? board.columns;
  const router = useRouter();
  const isMobile = useIsMobile();
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [subitemsByParent, setSubitemsByParent] = useState<Record<string, ItemWithCells[]>>({});
  const [newItemName, setNewItemName] = useState<Record<string, string>>({});
  const [isAddingItem, setIsAddingItem] = useState<Record<string, boolean>>({});
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [openItemId, setOpenItemId] = useState<string | null>(null);
  const parentRef = useRef<HTMLDivElement>(null);

  const canEdit = canEditItems(workspaceRole);
  const openItem =
    items.find((item) => item.id === openItemId) ??
    Object.values(subitemsByParent)
      .flat()
      .find((item) => item.id === openItemId);

  const toggleItemSelection = useCallback((itemId: string) => {
    setSelectedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  }, []);

  const selectAllItems = useCallback(() => {
    setSelectedItems(new Set(items.map((i) => i.id)));
  }, [items]);

  const clearSelection = useCallback(() => {
    setSelectedItems(new Set());
  }, []);

  const handleBulkActionComplete = useCallback(() => {
    router.refresh();
    clearSelection();
  }, [router, clearSelection]);

  // Group items by group_id
  const itemsByGroup = useMemo(() => {
    return items.reduce((acc, item) => {
      if (!acc[item.group_id]) {
        acc[item.group_id] = [];
      }
      acc[item.group_id].push(item);
      return acc;
    }, {} as Record<string, ItemWithCells[]>);
  }, [items]);

  // Flatten groups and items into virtual rows (including expanded subitems)
  const virtualRows = useMemo((): VirtualRow[] => {
    const rows: VirtualRow[] = [];
    
    for (const group of board.groups) {
      const groupItems = itemsByGroup[group.id] || [];
      const isCollapsed = collapsedGroups.has(group.id);
      
      // Group header
      rows.push({ 
        type: 'group-header', 
        groupId: group.id, 
        group, 
        itemCount: groupItems.length 
      });
      
      if (!isCollapsed) {
        // Items
        for (const item of groupItems) {
          const isExpanded = expandedItems.has(item.id);
          rows.push({ type: 'item', item, isExpanded });
          
          // Add subitems if expanded
          if (isExpanded && subitemsByParent[item.id]) {
            for (const subitem of subitemsByParent[item.id]) {
              rows.push({ type: 'subitem', item: subitem, parentId: item.id });
            }
          }
        }
        
        // Add item row
        if (canEdit) {
          rows.push({ type: 'add-item', groupId: group.id });
        }
      }
    }
    
    return rows;
  }, [board.groups, itemsByGroup, collapsedGroups, canEdit, expandedItems, subitemsByParent]);

  // Determine if we should virtualize (only for large lists)
  const shouldVirtualize = virtualRows.length > VIRTUALIZATION_THRESHOLD;

  const rowVirtualizer = useVirtualizer({
    count: virtualRows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    enabled: shouldVirtualize,
  });

  const toggleGroup = useCallback((groupId: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  }, []);

  const toggleItemExpanded = useCallback(async (itemId: string) => {
    const isCurrentlyExpanded = expandedItems.has(itemId);
    
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });

    // Fetch subitems if not already loaded and expanding
    if (!isCurrentlyExpanded && !subitemsByParent[itemId]) {
      // Fetch subitems from server
      const response = await fetch(`/api/items/${itemId}/subitems`);
      if (response.ok) {
        const data = await response.json();
        setSubitemsByParent((prev) => ({
          ...prev,
          [itemId]: data.subitems || [],
        }));
      }
    }
  }, [expandedItems, subitemsByParent]);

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

  const renderRow = (row: VirtualRow, style?: React.CSSProperties) => {
    switch (row.type) {
      case 'group-header':
        return (
          <div
            key={`group-${row.groupId}`}
            className="flex items-center w-full px-3 py-2 bg-muted/30 hover:bg-muted/50 transition-colors border-b"
            style={style}
          >
            <button
              type="button"
              onClick={() => toggleGroup(row.groupId)}
              className="w-9 shrink-0"
              aria-label={collapsedGroups.has(row.groupId) ? "Expand group" : "Collapse group"}
            >
              {collapsedGroups.has(row.groupId) ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
            <GroupHeader
              group={row.group}
              itemCount={row.itemCount}
              canEdit={canEdit}
              boardId={board.id}
              nextPosition={board.groups.length}
            />
          </div>
        );

      case 'item':
        const hasSubitems = (row.item.subitemCount || 0) > 0;
        return (
          <div key={row.item.id} style={style}>
            <TableRow
              item={row.item}
              columns={columns}
              members={members}
              canEdit={canEdit}
              onItemClick={setOpenItemId}
              isExpanded={row.isExpanded}
              hasSubitems={hasSubitems}
              onToggleExpand={hasSubitems ? () => toggleItemExpanded(row.item.id) : undefined}
              isSelected={selectedItems.has(row.item.id)}
              onSelectionChange={canEdit ? toggleItemSelection : undefined}
            />
          </div>
        );

      case 'subitem':
        return (
          <div key={row.item.id} style={style}>
            <TableRow
              item={row.item}
              columns={columns}
              members={members}
              canEdit={canEdit}
              onItemClick={setOpenItemId}
              isSubitem
            />
          </div>
        );

      case 'add-item':
        return (
          <div 
            key={`add-${row.groupId}`}
            data-tour="board-add-item"
            className="flex border-b bg-muted/5 hover:bg-muted/10 transition-colors"
            style={style}
          >
            <div className="w-12 shrink-0" />
            <div className="w-80 shrink-0 px-4 py-2 border-r">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddItem(row.groupId);
                }}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
                <Input
                  placeholder="Add new item..."
                  value={newItemName[row.groupId] || ""}
                  onChange={(e) =>
                    setNewItemName((prev) => ({
                      ...prev,
                      [row.groupId]: e.target.value,
                    }))
                  }
                  disabled={isAddingItem[row.groupId]}
                  className="h-8 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-0"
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
            {columns.map((column) => (
              <div key={column.id} className="w-40 shrink-0 border-r" />
            ))}
          </div>
        );
    }
  };

  const allItemsSelected = items.length > 0 && selectedItems.size === items.length;
  const someItemsSelected = selectedItems.size > 0 && selectedItems.size < items.length;

  return (
    <div className="h-full flex flex-col">
      {/* Header row - fixed */}
      <div className={cn(
        "sticky top-0 z-20 flex border-b bg-muted/50 backdrop-blur-sm",
        // Horizontal scroll on mobile
        isMobile && "overflow-x-auto scrollbar-hide"
      )}>
        {/* Checkbox column - sticky on mobile */}
        <div className={cn(
          "w-12 shrink-0 flex items-center justify-center",
          isMobile && "sticky left-0 z-10 bg-muted/50"
        )}>
          {canEdit && (
            <Checkbox
              checked={allItemsSelected ? true : someItemsSelected ? "indeterminate" : false}
              onCheckedChange={(checked) => {
                if (checked) {
                  selectAllItems();
                } else {
                  clearSelection();
                }
              }}
              className="touch-target"
            />
          )}
        </div>
        {/* Item name column - sticky on mobile */}
        <div className={cn(
          "shrink-0 px-4 py-2 font-medium text-sm border-r",
          isMobile ? "w-48 sticky left-12 z-10 bg-muted/50" : "w-80"
        )}>
          Item
        </div>
        {columns.map((column) => (
          <ColumnHeader
            key={column.id}
            column={column}
            canManage={canEdit}
          />
        ))}
        {canEdit && (
          <div className="w-12 shrink-0 flex items-center justify-center border-l">
            <AddColumnDialog boardId={board.id} position={board.columns.length} />
          </div>
        )}
      </div>

      {/* Scrollable content */}
      <div 
        ref={parentRef} 
        className={cn(
          "flex-1 overflow-auto",
          // Better mobile scrolling
          isMobile && "scroll-smooth-mobile"
        )}
        style={{ contain: 'strict' }}
      >
        {shouldVirtualize ? (
          // Virtualized rendering for large lists
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualItem) => {
              const row = virtualRows[virtualItem.index];
              return (
                <div
                  key={virtualItem.key}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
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
          // Standard rendering for small lists (better for interactivity)
          <div className="min-w-max">
            {virtualRows.map((row, index) => (
              <div key={index}>{renderRow(row)}</div>
            ))}
          </div>
        )}
      </div>

      {/* Bulk action toolbar */}
      {canEdit && (
        <BulkActionToolbar
          selectedIds={selectedItems}
          onClearSelection={clearSelection}
          members={members}
          groups={board.groups}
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
