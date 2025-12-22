"use client";

import { useState, useCallback } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { KanbanColumn } from "./kanban-column";
import { KanbanCard } from "./kanban-card";
import { updateCell } from "@/lib/actions/items";
import { canEditItems } from "@/lib/utils/permissions";
import type { BoardWithGroups, ItemWithCells, StatusOption } from "@/types/app.types";
import type { BoardColumn, Profile, WorkspaceMembership } from "@/types/database.types";

interface KanbanBoardProps {
  board: BoardWithGroups;
  items: ItemWithCells[];
  members: Profile[];
  statusColumn: BoardColumn;
  workspaceRole: WorkspaceMembership["role"];
}

export function KanbanBoard({
  board,
  items,
  members,
  statusColumn,
  workspaceRole,
}: KanbanBoardProps) {
  const [activeItem, setActiveItem] = useState<ItemWithCells | null>(null);
  const [localItems, setLocalItems] = useState(items);

  const canEdit = canEditItems(workspaceRole);
  
  const statusOptions = (statusColumn.config as { options?: StatusOption[] })?.options || [];

  // Group items by status
  const getItemsByStatus = useCallback(() => {
    const byStatus: Record<string, ItemWithCells[]> = {};
    
    // Initialize all status options
    statusOptions.forEach((option) => {
      byStatus[option.id] = [];
    });
    
    // Add "No Status" column
    byStatus["__none__"] = [];

    localItems.forEach((item) => {
      const cellValue = item.cells[statusColumn.id]?.value as { optionId?: string } | undefined;
      const statusId = cellValue?.optionId || "__none__";
      
      if (!byStatus[statusId]) {
        byStatus["__none__"].push(item);
      } else {
        byStatus[statusId].push(item);
      }
    });

    return byStatus;
  }, [localItems, statusColumn.id, statusOptions]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const item = localItems.find((i) => i.id === active.id);
    setActiveItem(item || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveItem(null);

    if (!over || !canEdit) return;

    const activeItemId = active.id as string;
    const overContainer = over.id as string;

    // Find the target status (container ID is the status option ID)
    let targetStatusId: string | null = null;
    
    // Check if dropped directly on a column
    if (statusOptions.find((o) => o.id === overContainer) || overContainer === "__none__") {
      targetStatusId = overContainer;
    } else {
      // Dropped on another card - find which column it's in
      const overItem = localItems.find((i) => i.id === overContainer);
      if (overItem) {
        const cellValue = overItem.cells[statusColumn.id]?.value as { optionId?: string } | undefined;
        targetStatusId = cellValue?.optionId || "__none__";
      }
    }

    if (!targetStatusId) return;

    // Update local state optimistically
    setLocalItems((prev) =>
      prev.map((item) => {
        if (item.id === activeItemId) {
          return {
            ...item,
            cells: {
              ...item.cells,
              [statusColumn.id]: {
                item_id: item.id,
                column_id: statusColumn.id,
                value: targetStatusId === "__none__" ? {} : { optionId: targetStatusId },
                updated_at: new Date().toISOString(),
                updated_by: "",
                version: (item.cells[statusColumn.id]?.version || 0) + 1,
              },
            },
          };
        }
        return item;
      })
    );

    // Persist to database
    if (targetStatusId === "__none__") {
      // Clear the status
      await updateCell(activeItemId, statusColumn.id, {});
    } else {
      await updateCell(activeItemId, statusColumn.id, { optionId: targetStatusId });
    }
  };

  const itemsByStatus = getItemsByStatus();

  // Build columns array including "No Status"
  const columns = [
    { id: "__none__", label: "No Status", color: "#9ca3af" },
    ...statusOptions.map((opt) => ({
      id: opt.id,
      label: opt.label,
      color: opt.color,
    })),
  ];

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 h-full overflow-x-auto pb-4">
        {columns.map((column) => {
          const columnItems = itemsByStatus[column.id] || [];
          
          return (
            <SortableContext
              key={column.id}
              id={column.id}
              items={columnItems.map((i) => i.id)}
              strategy={verticalListSortingStrategy}
            >
              <KanbanColumn
                id={column.id}
                title={column.label}
                color={column.color}
                count={columnItems.length}
              >
                {columnItems.map((item) => (
                  <KanbanCard
                    key={item.id}
                    item={item}
                    members={members}
                    canEdit={canEdit}
                  />
                ))}
              </KanbanColumn>
            </SortableContext>
          );
        })}
      </div>

      <DragOverlay>
        {activeItem && (
          <KanbanCard
            item={activeItem}
            members={members}
            canEdit={canEdit}
            isDragging
          />
        )}
      </DragOverlay>
    </DndContext>
  );
}

