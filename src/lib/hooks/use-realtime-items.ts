"use client";

import { useEffect, useState, useCallback } from "react";
import { useSupabaseClient } from "@/providers/supabase-provider";
import type { ItemWithCells } from "@/types/app.types";

interface UseRealtimeItemsOptions {
  /** Board ID to subscribe to */
  boardId: string;
  /** Initial items from server */
  initialItems: ItemWithCells[];
  /** Callback when items are updated */
  onUpdate?: (items: ItemWithCells[]) => void;
}

/**
 * Hook for realtime item updates in a board
 * Listens to INSERT, UPDATE, DELETE events on items table
 */
export function useRealtimeItems({
  boardId,
  initialItems,
  onUpdate,
}: UseRealtimeItemsOptions) {
  const supabase = useSupabaseClient();
  const [items, setItems] = useState<ItemWithCells[]>(initialItems);

  // Sync with server when initial items change
  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  // Subscribe to realtime changes
  useEffect(() => {
    if (!boardId) return;

    const channel = supabase
      .channel(`items:${boardId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "items",
          filter: `board_id=eq.${boardId}`,
        },
        async (payload) => {
          console.log("[Realtime] Item inserted:", payload.new.id);
          
          // Fetch the complete item with cells
          const { data: newItem } = await supabase
            .from("items")
            .select(`
              *,
              item_cells(*)
            `)
            .eq("id", payload.new.id)
            .single();

          if (newItem) {
            const itemWithCells = transformItemWithCells(newItem);
            setItems((prev) => {
              const updated = [...prev, itemWithCells];
              onUpdate?.(updated);
              return updated;
            });
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "items",
          filter: `board_id=eq.${boardId}`,
        },
        (payload) => {
          console.log("[Realtime] Item updated:", payload.new.id);
          
          setItems((prev) => {
            const updated = prev.map((item) =>
              item.id === payload.new.id
                ? { ...item, ...payload.new }
                : item
            );
            onUpdate?.(updated);
            return updated;
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "items",
          filter: `board_id=eq.${boardId}`,
        },
        (payload) => {
          console.log("[Realtime] Item deleted:", payload.old.id);
          
          setItems((prev) => {
            const updated = prev.filter((item) => item.id !== payload.old.id);
            onUpdate?.(updated);
            return updated;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [boardId, supabase, onUpdate]);

  // Subscribe to cell updates
  useEffect(() => {
    if (!boardId) return;

    const channel = supabase
      .channel(`cells:${boardId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "item_cells",
        },
        (payload) => {
          const itemId = (payload.new as Record<string, unknown>)?.item_id || 
                        (payload.old as Record<string, unknown>)?.item_id;
          
          if (!itemId) return;

          // Check if this cell belongs to an item in our board
          setItems((prev) => {
            const itemIndex = prev.findIndex((i) => i.id === itemId);
            if (itemIndex === -1) return prev;

            const updated = [...prev];
            const item = { ...updated[itemIndex] };
            
            if (payload.eventType === "DELETE") {
              const columnId = (payload.old as Record<string, unknown>).column_id as string;
              const { [columnId]: _, ...remainingCells } = item.cells;
              item.cells = remainingCells;
            } else {
              const cell = payload.new as Record<string, unknown>;
              item.cells = {
                ...item.cells,
                [cell.column_id as string]: {
                  item_id: cell.item_id as string,
                  column_id: cell.column_id as string,
                  value: cell.value,
                  updated_at: cell.updated_at as string,
                  updated_by: cell.updated_by as string,
                  version: cell.version as number,
                },
              };
            }
            
            updated[itemIndex] = item as ItemWithCells;
            onUpdate?.(updated);
            return updated;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [boardId, supabase, onUpdate]);

  // Optimistic update helper
  const optimisticUpdate = useCallback(
    (itemId: string, updates: Partial<ItemWithCells>) => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId ? { ...item, ...updates } : item
        )
      );
    },
    []
  );

  return {
    items,
    setItems,
    optimisticUpdate,
  };
}

/**
 * Transform raw item data to ItemWithCells format
 */
function transformItemWithCells(rawItem: Record<string, unknown>): ItemWithCells {
  const cells = (rawItem.item_cells as Array<Record<string, unknown>> || []).reduce(
    (acc, cell) => {
      acc[cell.column_id as string] = {
        item_id: cell.item_id as string,
        column_id: cell.column_id as string,
        value: cell.value,
        updated_at: cell.updated_at as string,
        updated_by: cell.updated_by as string,
        version: cell.version as number,
      };
      return acc;
    },
    {} as ItemWithCells["cells"]
  );

  return {
    id: rawItem.id as string,
    board_id: rawItem.board_id as string,
    group_id: rawItem.group_id as string,
    name: rawItem.name as string,
    position: rawItem.position as number,
    parent_item_id: rawItem.parent_item_id as string | null,
    created_at: rawItem.created_at as string,
    created_by: rawItem.created_by as string,
    deleted_at: rawItem.deleted_at as string | null,
    cells,
    subitemCount: rawItem.subitem_count as number | undefined,
  };
}
