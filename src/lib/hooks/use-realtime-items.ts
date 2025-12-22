"use client";

import { useEffect, useState, useCallback } from "react";
import { useSupabaseClient } from "@/providers/supabase-provider";
import type { ItemWithCells, RealtimeEvent } from "@/types/app.types";
import type { BoardItem, ItemCell } from "@/types/database.types";

/**
 * Hook to subscribe to realtime updates for board items
 */
export function useRealtimeItems(
  boardId: string,
  initialItems: ItemWithCells[]
) {
  const supabase = useSupabaseClient();
  const [items, setItems] = useState<ItemWithCells[]>(initialItems);

  // Update items when initialItems changes (e.g., on navigation)
  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  // Handle item changes
  const handleItemChange = useCallback(
    (
      eventType: RealtimeEvent,
      newRecord: BoardItem | null,
      oldRecord: BoardItem | null
    ) => {
      setItems((currentItems) => {
        switch (eventType) {
          case "INSERT":
            if (newRecord && newRecord.board_id === boardId) {
              // Add new item with empty cells
              return [
                ...currentItems,
                {
                  ...newRecord,
                  cells: {},
                  assignee: null,
                },
              ];
            }
            return currentItems;

          case "UPDATE":
            if (newRecord) {
              return currentItems.map((item) =>
                item.id === newRecord.id
                  ? { ...item, ...newRecord }
                  : item
              );
            }
            return currentItems;

          case "DELETE":
            if (oldRecord) {
              return currentItems.filter((item) => item.id !== oldRecord.id);
            }
            return currentItems;

          default:
            return currentItems;
        }
      });
    },
    [boardId]
  );

  // Handle cell changes
  const handleCellChange = useCallback(
    (
      eventType: RealtimeEvent,
      newRecord: ItemCell | null,
      oldRecord: ItemCell | null
    ) => {
      setItems((currentItems) =>
        currentItems.map((item) => {
          if (newRecord && item.id === newRecord.item_id) {
            if (eventType === "DELETE" && oldRecord) {
              const { [oldRecord.column_id]: _, ...remainingCells } = item.cells;
              return { ...item, cells: remainingCells };
            }
            return {
              ...item,
              cells: {
                ...item.cells,
                [newRecord.column_id]: newRecord,
              },
            };
          }
          return item;
        })
      );
    },
    []
  );

  useEffect(() => {
    // Subscribe to board_items changes
    const itemsChannel = supabase
      .channel(`board_items:${boardId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "board_items",
          filter: `board_id=eq.${boardId}`,
        },
        (payload) => {
          handleItemChange(
            payload.eventType as RealtimeEvent,
            payload.new as BoardItem | null,
            payload.old as BoardItem | null
          );
        }
      )
      .subscribe();

    // Subscribe to item_cells changes for items in this board
    const cellsChannel = supabase
      .channel(`item_cells:${boardId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "item_cells",
        },
        (payload) => {
          handleCellChange(
            payload.eventType as RealtimeEvent,
            payload.new as ItemCell | null,
            payload.old as ItemCell | null
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(itemsChannel);
      supabase.removeChannel(cellsChannel);
    };
  }, [boardId, supabase, handleItemChange, handleCellChange]);

  return items;
}

