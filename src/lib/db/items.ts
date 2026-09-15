import { createClient } from "@/lib/supabase/server";
import { connectTarget, mirrorConfig, resolveMirrorValue } from "@/lib/mirrors/resolve";
import { getWorkDocTitles } from "@/lib/db/docs";
import type { BoardColumn, ItemCell, Profile } from "@/types/database.types";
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

  const { data: columns } = await supabase
    .from("board_columns")
    .select("id, type, key, name, config, board_id, position, created_at")
    .eq("board_id", boardId);

  await hydrateLiveColumns(supabase, cellsByItem, (columns ?? []) as BoardColumn[]);

  return items.map((item) => ({
    ...item,
    cells: cellsByItem[item.id] || {},
    assignee: item.assignee_id ? assigneesMap[item.assignee_id] || null : null,
    subitemCount: subitemCountByParent[item.id] || 0,
    isBlocked: badges.blocked.has(item.id),
    totalTimeMinutes: badges.minutes[item.id] || 0,
  }));
}

async function hydrateLiveColumns(
  supabase: Awaited<ReturnType<typeof createClient>>,
  cellsByItem: Record<string, Record<string, ItemCell>>,
  columns: BoardColumn[]
) {
  const connectColumns = columns.filter((column) => column.type === "connect");
  const mirrorColumns = columns.filter((column) => column.type === "mirror");
  const docColumns = columns.filter((column) => column.type === "doc");

  const remoteItemIds = new Set<string>();
  for (const cells of Object.values(cellsByItem)) {
    for (const column of connectColumns) {
      const target = connectTarget(cells[column.id]?.value);
      if (target) remoteItemIds.add(target.itemId);
    }
  }

  const remoteCells: Record<string, Record<string, ItemCell>> = {};
  let remoteColumns: BoardColumn[] = [];
  if (remoteItemIds.size > 0 && mirrorColumns.length > 0) {
    const { data: remoteItems } = await supabase
      .from("item_cells")
      .select("*")
      .in("item_id", [...remoteItemIds]);
    for (const cell of remoteItems ?? []) {
      if (!remoteCells[cell.item_id]) remoteCells[cell.item_id] = {};
      remoteCells[cell.item_id][cell.column_id] = cell;
    }
    const remoteBoardIds = [
      ...new Set(
        mirrorColumns
          .map((column) => {
            const config = mirrorConfig(column.config);
            if (!config) return null;
            for (const cells of Object.values(cellsByItem)) {
              const target = connectTarget(cells[config.connectColumnId]?.value);
              if (target) return target.boardId;
            }
            return null;
          })
          .filter((id): id is string => Boolean(id))
      ),
    ];
    if (remoteBoardIds.length > 0) {
      const { data } = await supabase
        .from("board_columns")
        .select("id, type, key, name, config, board_id, position, created_at")
        .in("board_id", remoteBoardIds);
      remoteColumns = (data ?? []) as BoardColumn[];
    }
  }

  for (const [itemId, cells] of Object.entries(cellsByItem)) {
    for (const column of mirrorColumns) {
      const config = mirrorConfig(column.config);
      const target = config ? connectTarget(cells[config.connectColumnId]?.value) : null;
      const value = target
        ? resolveMirrorValue(cells, column, remoteCells[target.itemId] || {}, remoteColumns)
        : "";
      cells[column.id] = {
        item_id: itemId,
        column_id: column.id,
        value: { value },
        updated_at: new Date().toISOString(),
        updated_by: "mirror",
        version: 1,
      } as ItemCell;
    }
  }

  const docIds = new Set<string>();
  for (const cells of Object.values(cellsByItem)) {
    for (const column of docColumns) {
      const docId = (cells[column.id]?.value as { docId?: string } | undefined)?.docId;
      if (docId) docIds.add(docId);
    }
  }
  const titles = await getWorkDocTitles([...docIds]);
  for (const cells of Object.values(cellsByItem)) {
    for (const column of docColumns) {
      const current = cells[column.id];
      const docId = (current?.value as { docId?: string } | undefined)?.docId;
      if (!docId || !current) continue;
      current.value = { docId, title: titles[docId] || "Untitled" };
    }
  }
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

export async function getDeletedWorkspaceItems(workspaceId: string): Promise<
  Array<{
    id: string;
    name: string;
    deleted_at: string | null;
    board_id: string;
    board_name: string;
  }>
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("board_items")
    .select("id, name, deleted_at, board_id, boards!inner(name, workspace_id)")
    .eq("boards.workspace_id", workspaceId)
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(100);

  if (error || !data) {
    return [];
  }

  return data.map((row) => {
    const board = row.boards as unknown as { name?: string } | { name?: string }[] | null;
    const boardName = Array.isArray(board) ? board[0]?.name : board?.name;
    return {
      id: row.id,
      name: row.name,
      deleted_at: row.deleted_at,
      board_id: row.board_id,
      board_name: boardName || "Board",
    };
  });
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
