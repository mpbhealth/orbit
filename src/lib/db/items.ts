import { createClient } from "@/lib/supabase/server";
import type { BoardItem, ItemCell, Profile } from "@/types/database.types";
import type { ItemWithCells } from "@/types/app.types";

/**
 * Get all items for a board with their cells
 */
export async function getBoardItems(boardId: string): Promise<ItemWithCells[]> {
  const supabase = await createClient();

  // Fetch items
  const { data: items, error: itemsError } = await supabase
    .from("board_items")
    .select(`
      *,
      assignee:profiles!board_items_assignee_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("board_id", boardId)
    .order("position");

  if (itemsError || !items) {
    return [];
  }

  // Fetch all cells for these items
  const itemIds = items.map((item) => item.id);
  
  if (itemIds.length === 0) {
    return items.map((item) => ({
      ...item,
      cells: {},
      assignee: item.assignee as Profile | null,
    }));
  }

  const { data: cells } = await supabase
    .from("item_cells")
    .select("*")
    .in("item_id", itemIds);

  // Group cells by item
  const cellsByItem: Record<string, Record<string, ItemCell>> = {};
  
  (cells || []).forEach((cell) => {
    if (!cellsByItem[cell.item_id]) {
      cellsByItem[cell.item_id] = {};
    }
    cellsByItem[cell.item_id][cell.column_id] = cell;
  });

  return items.map((item) => ({
    ...item,
    cells: cellsByItem[item.id] || {},
    assignee: item.assignee as Profile | null,
  }));
}

/**
 * Get items grouped by their group_id
 */
export async function getItemsByGroup(boardId: string): Promise<Record<string, ItemWithCells[]>> {
  const items = await getBoardItems(boardId);
  
  const grouped: Record<string, ItemWithCells[]> = {};
  
  items.forEach((item) => {
    if (!grouped[item.group_id]) {
      grouped[item.group_id] = [];
    }
    grouped[item.group_id].push(item);
  });

  return grouped;
}

/**
 * Get a single item with cells
 */
export async function getItem(itemId: string): Promise<ItemWithCells | null> {
  const supabase = await createClient();

  const { data: item, error } = await supabase
    .from("board_items")
    .select(`
      *,
      assignee:profiles!board_items_assignee_id_fkey (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("id", itemId)
    .single();

  if (error || !item) {
    return null;
  }

  const { data: cells } = await supabase
    .from("item_cells")
    .select("*")
    .eq("item_id", itemId);

  const cellsMap: Record<string, ItemCell> = {};
  (cells || []).forEach((cell) => {
    cellsMap[cell.column_id] = cell;
  });

  return {
    ...item,
    cells: cellsMap,
    assignee: item.assignee as Profile | null,
  };
}

/**
 * Get workspace members for assignee picker
 */
export async function getWorkspaceMembers(workspaceId: string): Promise<Profile[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workspace_memberships")
    .select(`
      user:profiles (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  if (error || !data) {
    return [];
  }

  return data
    .filter((m) => m.user)
    .map((m) => m.user as unknown as Profile);
}

