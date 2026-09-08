import { createClient } from "@/lib/supabase/server";
import type { ItemCell, Profile } from "@/types/database.types";
import type { ItemWithCells } from "@/types/app.types";

async function loadItemBadges(
  supabase: Awaited<ReturnType<typeof createClient>>,
  itemIds: string[]
): Promise<{ blocked: Set<string>; minutes: Record<string, number> }> {
  const blocked = new Set<string>();
  const minutes: Record<string, number> = {};
  if (itemIds.length === 0) return { blocked, minutes };

  const [{ data: deps }, { data: entries }] = await Promise.all([
    supabase
      .from("item_dependencies")
      .select("target_item_id, type")
      .in("target_item_id", itemIds)
      .eq("type", "blocks"),
    supabase
      .from("time_entries")
      .select("item_id, duration_minutes, is_running")
      .in("item_id", itemIds),
  ]);

  for (const dep of deps || []) {
    blocked.add(dep.target_item_id);
  }
  for (const entry of entries || []) {
    if (entry.is_running) continue;
    minutes[entry.item_id] = (minutes[entry.item_id] || 0) + (entry.duration_minutes || 0);
  }

  return { blocked, minutes };
}

/**
 * Get all items for a board with their cells (excludes soft-deleted)
 * By default, only returns top-level items (parent_id is null)
 */
export async function getBoardItems(
  boardId: string,
  options: { includeSubitems?: boolean } = {}
): Promise<ItemWithCells[]> {
  const supabase = await createClient();

  // Fetch items (excluding soft-deleted)
  let query = supabase
    .from("board_items")
    .select("*")
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .order("position");

  // Only fetch top-level items by default
  if (!options.includeSubitems) {
    query = query.is("parent_id", null);
  }

  const { data: items, error: itemsError } = await query;

  if (itemsError) {
    throw new Error(`Failed to load board items: ${itemsError.message}`);
  }
  if (!items) {
    return [];
  }

  // Fetch all cells for these items
  const itemIds = items.map((item) => item.id);
  
  if (itemIds.length === 0) {
    return items.map((item) => ({
      ...item,
      cells: {},
      assignee: null,
    }));
  }

  // Fetch cells
  const { data: cells } = await supabase
    .from("item_cells")
    .select("*")
    .in("item_id", itemIds);

  // Fetch assignees
  const assigneeIds = [...new Set(items.map((i) => i.assignee_id).filter(Boolean))] as string[];
  let assigneesMap: Record<string, Profile> = {};

  if (assigneeIds.length > 0) {
    const { data: assignees } = await supabase
      .from("profiles")
      .select("*")
      .in("id", assigneeIds);
    
    assigneesMap = Object.fromEntries(
      (assignees || []).map((a) => [a.id, a])
    );
  }

  // Group cells by item
  const cellsByItem: Record<string, Record<string, ItemCell>> = {};
  
  (cells || []).forEach((cell) => {
    if (!cellsByItem[cell.item_id]) {
      cellsByItem[cell.item_id] = {};
    }
    cellsByItem[cell.item_id][cell.column_id] = cell;
  });

  // Fetch subitem counts
  const { data: subitemCounts } = await supabase
    .from("board_items")
    .select("parent_id")
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .not("parent_id", "is", null);

  const subitemCountByParent: Record<string, number> = {};
  (subitemCounts || []).forEach((item) => {
    if (item.parent_id) {
      subitemCountByParent[item.parent_id] = (subitemCountByParent[item.parent_id] || 0) + 1;
    }
  });

  const badges = await loadItemBadges(supabase, itemIds);

  return items.map((item) => ({
    ...item,
    cells: cellsByItem[item.id] || {},
    assignee: item.assignee_id ? assigneesMap[item.assignee_id] || null : null,
    subitemCount: subitemCountByParent[item.id] || 0,
    isBlocked: badges.blocked.has(item.id),
    totalTimeMinutes: badges.minutes[item.id] || 0,
  }));
}

/**
 * Get items for a board with pagination (cursor-based)
 */
export async function getBoardItemsPaginated(
  boardId: string,
  options: {
    cursor?: string;
    limit?: number;
    groupId?: string;
  } = {}
): Promise<{ items: ItemWithCells[]; nextCursor: string | null }> {
  const supabase = await createClient();
  const limit = options.limit || 50;

  // Build query
  let query = supabase
    .from("board_items")
    .select("*")
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .order("position")
    .limit(limit + 1); // Fetch one extra to check for more

  if (options.groupId) {
    query = query.eq("group_id", options.groupId);
  }

  if (options.cursor) {
    query = query.gt("id", options.cursor);
  }

  const { data: items, error } = await query;

  if (error) {
    throw new Error(`Failed to load board items: ${error.message}`);
  }
  if (!items) {
    return { items: [], nextCursor: null };
  }

  // Check if there are more items
  const hasMore = items.length > limit;
  const resultItems = hasMore ? items.slice(0, limit) : items;
  const nextCursor = hasMore ? resultItems[resultItems.length - 1].id : null;

  // Fetch cells for items
  const itemIds = resultItems.map((item) => item.id);
  
  if (itemIds.length === 0) {
    return { items: [], nextCursor: null };
  }

  const { data: cells } = await supabase
    .from("item_cells")
    .select("*")
    .in("item_id", itemIds);

  // Fetch assignees
  const assigneeIds = [...new Set(resultItems.map((i) => i.assignee_id).filter(Boolean))] as string[];
  let assigneesMap: Record<string, Profile> = {};

  if (assigneeIds.length > 0) {
    const { data: assignees } = await supabase
      .from("profiles")
      .select("*")
      .in("id", assigneeIds);
    
    assigneesMap = Object.fromEntries(
      (assignees || []).map((a) => [a.id, a])
    );
  }

  // Group cells by item
  const cellsByItem: Record<string, Record<string, ItemCell>> = {};
  
  (cells || []).forEach((cell) => {
    if (!cellsByItem[cell.item_id]) {
      cellsByItem[cell.item_id] = {};
    }
    cellsByItem[cell.item_id][cell.column_id] = cell;
  });

  const itemsWithCells = resultItems.map((item) => ({
    ...item,
    cells: cellsByItem[item.id] || {},
    assignee: item.assignee_id ? assigneesMap[item.assignee_id] || null : null,
  }));

  return { items: itemsWithCells, nextCursor };
}

/**
 * Get items grouped by their group_id (excludes soft-deleted)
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
 * Get a single item with cells (excludes soft-deleted)
 */
export async function getItem(itemId: string): Promise<ItemWithCells | null> {
  const supabase = await createClient();

  const { data: item, error } = await supabase
    .from("board_items")
    .select("*")
    .eq("id", itemId)
    .is("deleted_at", null)
    .single();

  if (error || !item) {
    return null;
  }

  // Fetch cells
  const { data: cells } = await supabase
    .from("item_cells")
    .select("*")
    .eq("item_id", itemId);

  // Fetch assignee
  let assignee: Profile | null = null;
  if (item.assignee_id) {
    const { data: assigneeData } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", item.assignee_id)
      .single();
    assignee = assigneeData;
  }

  const cellsMap: Record<string, ItemCell> = {};
  (cells || []).forEach((cell) => {
    cellsMap[cell.column_id] = cell;
  });

  const badges = await loadItemBadges(supabase, [itemId]);

  return {
    ...item,
    cells: cellsMap,
    assignee,
    isBlocked: badges.blocked.has(itemId),
    totalTimeMinutes: badges.minutes[itemId] || 0,
  };
}

/**
 * Get soft-deleted items for a board (for restore functionality)
 */
export async function getDeletedItems(boardId: string): Promise<ItemWithCells[]> {
  const supabase = await createClient();

  const { data: items, error } = await supabase
    .from("board_items")
    .select("*")
    .eq("board_id", boardId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error || !items) {
    return [];
  }

  return items.map((item) => ({
    ...item,
    cells: {},
    assignee: null,
  }));
}

/**
 * Get workspace members for assignee picker
 */
export async function getWorkspaceMembers(workspaceId: string): Promise<Profile[]> {
  const supabase = await createClient();

  const { data: memberships } = await supabase
    .from("workspace_memberships")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  if (!memberships || memberships.length === 0) {
    return [];
  }

  const userIds = memberships.map((m) => m.user_id);

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .in("id", userIds);

  return profiles || [];
}

/**
 * Get subitems for a parent item
 */
export async function getSubitems(parentId: string): Promise<ItemWithCells[]> {
  const supabase = await createClient();

  const { data: items, error } = await supabase
    .from("board_items")
    .select("*")
    .eq("parent_id", parentId)
    .is("deleted_at", null)
    .order("position");

  if (error || !items) {
    return [];
  }

  // Fetch cells
  const itemIds = items.map((item) => item.id);
  
  if (itemIds.length === 0) {
    return [];
  }

  const { data: cells } = await supabase
    .from("item_cells")
    .select("*")
    .in("item_id", itemIds);

  // Fetch assignees
  const assigneeIds = [...new Set(items.map((i) => i.assignee_id).filter(Boolean))] as string[];
  let assigneesMap: Record<string, Profile> = {};

  if (assigneeIds.length > 0) {
    const { data: assignees } = await supabase
      .from("profiles")
      .select("*")
      .in("id", assigneeIds);
    
    assigneesMap = Object.fromEntries(
      (assignees || []).map((a) => [a.id, a])
    );
  }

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
    assignee: item.assignee_id ? assigneesMap[item.assignee_id] || null : null,
  }));
}

/**
 * Create a subitem under a parent item
 */
export async function createSubitem(
  parentId: string,
  name: string,
  userId: string
): Promise<ItemWithCells | null> {
  const supabase = await createClient();

  // Get parent item to inherit board_id and group_id
  const { data: parent, error: parentError } = await supabase
    .from("board_items")
    .select("board_id, group_id")
    .eq("id", parentId)
    .single();

  if (parentError || !parent) {
    return null;
  }

  // Get max position for subitems
  const { data: existingSubitems } = await supabase
    .from("board_items")
    .select("position")
    .eq("parent_id", parentId)
    .order("position", { ascending: false })
    .limit(1);

  const position = existingSubitems && existingSubitems.length > 0 
    ? existingSubitems[0].position + 1 
    : 0;

  const { data: newItem, error } = await supabase
    .from("board_items")
    .insert({
      board_id: parent.board_id,
      group_id: parent.group_id,
      parent_id: parentId,
      name,
      position,
      created_by: userId,
    })
    .select()
    .single();

  if (error || !newItem) {
    console.error("Error creating subitem:", error);
    return null;
  }

  return {
    ...newItem,
    cells: {},
    assignee: null,
  };
}
