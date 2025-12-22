"use client";

import { useState, useCallback } from "react";
import { Plus, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { TableRow } from "./table-row";
import { ColumnHeader } from "./column-header";
import { AddColumnDialog } from "./add-column-dialog";
import { createItem } from "@/lib/actions/items";
import { canEditItems } from "@/lib/utils/permissions";
import { cn } from "@/lib/utils/cn";
import type { BoardWithGroups, ItemWithCells } from "@/types/app.types";
import type { Profile, WorkspaceMembership } from "@/types/database.types";

interface BoardDataTableProps {
  board: BoardWithGroups;
  items: ItemWithCells[];
  members: Profile[];
  workspaceRole: WorkspaceMembership["role"];
}

export function BoardDataTable({
  board,
  items,
  members,
  workspaceRole,
}: BoardDataTableProps) {
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [newItemName, setNewItemName] = useState<Record<string, string>>({});
  const [isAddingItem, setIsAddingItem] = useState<Record<string, boolean>>({});

  const canEdit = canEditItems(workspaceRole);

  // Group items by group_id
  const itemsByGroup = items.reduce((acc, item) => {
    if (!acc[item.group_id]) {
      acc[item.group_id] = [];
    }
    acc[item.group_id].push(item);
    return acc;
  }, {} as Record<string, ItemWithCells[]>);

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

  const handleAddItem = async (groupId: string) => {
    const name = newItemName[groupId]?.trim();
    if (!name) return;

    setIsAddingItem((prev) => ({ ...prev, [groupId]: true }));

    const formData = new FormData();
    formData.append("boardId", board.id);
    formData.append("groupId", groupId);
    formData.append("name", name);

    await createItem(formData);

    setNewItemName((prev) => ({ ...prev, [groupId]: "" }));
    setIsAddingItem((prev) => ({ ...prev, [groupId]: false }));
  };

  return (
    <div className="h-full flex flex-col">
      <ScrollArea className="flex-1">
        <div className="min-w-max">
          {/* Header row */}
          <div className="sticky top-0 z-20 flex border-b bg-muted/50 backdrop-blur-sm">
            <div className="w-12 shrink-0" /> {/* Expand/collapse column */}
            <div className="w-80 shrink-0 px-4 py-2 font-medium text-sm border-r">
              Item
            </div>
            {board.columns.map((column) => (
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

          {/* Groups */}
          {board.groups.map((group) => {
            const groupItems = itemsByGroup[group.id] || [];
            const isCollapsed = collapsedGroups.has(group.id);

            return (
              <div key={group.id} className="border-b">
                {/* Group header */}
                <button
                  onClick={() => toggleGroup(group.id)}
                  className="flex items-center w-full px-3 py-2 bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="w-9">
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </div>
                  <div
                    className="h-3 w-3 rounded-full mr-3"
                    style={{ backgroundColor: group.color || "#6b7280" }}
                  />
                  <span className="font-medium text-sm">{group.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    ({groupItems.length} items)
                  </span>
                </button>

                {/* Group items */}
                {!isCollapsed && (
                  <div>
                    {groupItems.map((item) => (
                      <TableRow
                        key={item.id}
                        item={item}
                        columns={board.columns}
                        members={members}
                        canEdit={canEdit}
                      />
                    ))}

                    {/* Add new item row */}
                    {canEdit && (
                      <div className="flex border-t bg-muted/5 hover:bg-muted/10 transition-colors">
                        <div className="w-12 shrink-0" />
                        <div className="w-80 shrink-0 px-4 py-2 border-r">
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAddItem(group.id);
                            }}
                            className="flex items-center gap-2"
                          >
                            <Plus className="h-4 w-4 text-muted-foreground shrink-0" />
                            <Input
                              placeholder="Add new item..."
                              value={newItemName[group.id] || ""}
                              onChange={(e) =>
                                setNewItemName((prev) => ({
                                  ...prev,
                                  [group.id]: e.target.value,
                                }))
                              }
                              disabled={isAddingItem[group.id]}
                              className="h-8 border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-0"
                            />
                            {newItemName[group.id]?.trim() && (
                              <Button
                                type="submit"
                                size="sm"
                                variant="ghost"
                                className="h-7"
                                disabled={isAddingItem[group.id]}
                              >
                                Add
                              </Button>
                            )}
                          </form>
                        </div>
                        {/* Empty cells */}
                        {board.columns.map((column) => (
                          <div
                            key={column.id}
                            className="w-40 shrink-0 border-r"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}

