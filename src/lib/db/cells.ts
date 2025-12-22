import { createClient } from "@/lib/supabase/server";
import type { ItemCell, Json } from "@/types/database.types";

/**
 * Get all cells for an item
 */
export async function getItemCells(itemId: string): Promise<ItemCell[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_cells")
    .select("*")
    .eq("item_id", itemId);

  if (error) {
    return [];
  }

  return data;
}

/**
 * Get a specific cell value
 */
export async function getCellValue(
  itemId: string,
  columnId: string
): Promise<ItemCell | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_cells")
    .select("*")
    .eq("item_id", itemId)
    .eq("column_id", columnId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get cells for multiple items
 */
export async function getCellsForItems(
  itemIds: string[]
): Promise<Record<string, Record<string, ItemCell>>> {
  if (itemIds.length === 0) return {};

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_cells")
    .select("*")
    .in("item_id", itemIds);

  if (error || !data) {
    return {};
  }

  // Group cells by item_id -> column_id
  const cellsByItem: Record<string, Record<string, ItemCell>> = {};

  data.forEach((cell) => {
    if (!cellsByItem[cell.item_id]) {
      cellsByItem[cell.item_id] = {};
    }
    cellsByItem[cell.item_id][cell.column_id] = cell;
  });

  return cellsByItem;
}

/**
 * Update a cell value (or create if doesn't exist)
 */
export async function upsertCellValue(
  itemId: string,
  columnId: string,
  value: Json,
  userId: string
): Promise<ItemCell | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_cells")
    .upsert(
      {
        item_id: itemId,
        column_id: columnId,
        value,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "item_id,column_id",
      }
    )
    .select()
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Delete a cell value
 */
export async function deleteCellValue(
  itemId: string,
  columnId: string
): Promise<void> {
  const supabase = await createClient();

  await supabase
    .from("item_cells")
    .delete()
    .eq("item_id", itemId)
    .eq("column_id", columnId);
}

