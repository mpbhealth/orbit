import { createClient } from "@/lib/supabase/server";
import type { ItemDependency } from "@/types/database.types";
import type { DependencyWithItem } from "@/types/app.types";

/**
 * Get all dependencies for an item (both blocking and blocked-by)
 */
export async function getItemDependencies(itemId: string): Promise<{
  blocking: DependencyWithItem[];
  blockedBy: DependencyWithItem[];
  relatesTo: DependencyWithItem[];
}> {
  const supabase = await createClient();

  // Get items that block this item (where this item is target)
  const { data: blockingDeps } = await supabase
    .from("item_dependencies")
    .select(`
      id,
      source_item_id,
      type,
      source_item:board_items!item_dependencies_source_item_id_fkey (
        id,
        name
      )
    `)
    .eq("target_item_id", itemId)
    .eq("type", "blocks");

  // Get items blocked by this item (where this item is source)
  const { data: blockedDeps } = await supabase
    .from("item_dependencies")
    .select(`
      id,
      target_item_id,
      type,
      target_item:board_items!item_dependencies_target_item_id_fkey (
        id,
        name
      )
    `)
    .eq("source_item_id", itemId)
    .eq("type", "blocks");

  // Get related items
  const { data: relatesDeps } = await supabase
    .from("item_dependencies")
    .select(`
      id,
      source_item_id,
      target_item_id,
      type,
      source_item:board_items!item_dependencies_source_item_id_fkey (
        id,
        name
      ),
      target_item:board_items!item_dependencies_target_item_id_fkey (
        id,
        name
      )
    `)
    .or(`source_item_id.eq.${itemId},target_item_id.eq.${itemId}`)
    .eq("type", "relates_to");

  const blocking: DependencyWithItem[] = (blockingDeps || []).map((d: any) => ({
    id: d.id,
    itemId: d.source_item_id,
    itemName: d.source_item?.name || "Unknown",
    type: "blocks" as const,
  }));

  const blockedBy: DependencyWithItem[] = (blockedDeps || []).map((d: any) => ({
    id: d.id,
    itemId: d.target_item_id,
    itemName: d.target_item?.name || "Unknown",
    type: "blocked_by" as const,
  }));

  const relatesTo: DependencyWithItem[] = (relatesDeps || []).map((d: any) => {
    const isSource = d.source_item_id === itemId;
    return {
      id: d.id,
      itemId: isSource ? d.target_item_id : d.source_item_id,
      itemName: isSource ? d.target_item?.name : d.source_item?.name || "Unknown",
      type: "relates_to" as const,
    };
  });

  return { blocking, blockedBy, relatesTo };
}

/**
 * Check if an item is blocked by incomplete dependencies
 */
export async function isItemBlocked(itemId: string): Promise<boolean> {
  const supabase = await createClient();

  // Get the board to find status column
  const { data: item } = await supabase
    .from("board_items")
    .select("board_id")
    .eq("id", itemId)
    .single();

  if (!item) return false;

  const { data: statusColumn } = await supabase
    .from("board_columns")
    .select("id")
    .eq("board_id", item.board_id)
    .eq("key", "status")
    .single();

  if (!statusColumn) return false;

  // Get blocking items
  const { data: blockingDeps } = await supabase
    .from("item_dependencies")
    .select("source_item_id")
    .eq("target_item_id", itemId)
    .eq("type", "blocks");

  if (!blockingDeps || blockingDeps.length === 0) return false;

  // Check if any blocking item is not done
  for (const dep of blockingDeps) {
    const { data: cell } = await supabase
      .from("item_cells")
      .select("value")
      .eq("item_id", dep.source_item_id)
      .eq("column_id", statusColumn.id)
      .single();

    const optionId = (cell?.value as { optionId?: string })?.optionId;
    if (optionId !== "done") {
      return true;
    }
  }

  return false;
}

/**
 * Create a dependency between two items
 */
export async function createDependency(
  sourceItemId: string,
  targetItemId: string,
  type: ItemDependency["type"],
  userId: string
): Promise<ItemDependency | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("item_dependencies")
    .insert({
      source_item_id: sourceItemId,
      target_item_id: targetItemId,
      type,
      created_by: userId,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating dependency:", error);
    return null;
  }

  return data;
}

/**
 * Delete a dependency
 */
export async function deleteDependency(dependencyId: string): Promise<boolean> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("item_dependencies")
    .delete()
    .eq("id", dependencyId);

  return !error;
}

/**
 * Get items available for dependency (same board, not self, not already linked)
 */
export async function getAvailableDependencyItems(
  itemId: string,
  boardId: string
): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();

  // Get existing dependencies
  const { data: existingDeps } = await supabase
    .from("item_dependencies")
    .select("source_item_id, target_item_id")
    .or(`source_item_id.eq.${itemId},target_item_id.eq.${itemId}`);

  const linkedIds = new Set<string>();
  linkedIds.add(itemId); // Exclude self
  (existingDeps || []).forEach((d) => {
    linkedIds.add(d.source_item_id);
    linkedIds.add(d.target_item_id);
  });

  // Get all items in the board except linked ones
  const { data: items } = await supabase
    .from("board_items")
    .select("id, name")
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .is("parent_id", null) // Only top-level items
    .order("name");

  return (items || []).filter((i) => !linkedIds.has(i.id));
}




