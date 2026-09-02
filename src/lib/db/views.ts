import { createClient } from "@/lib/supabase/server";
import type { BoardView, Json } from "@/types/database.types";

export type BoardDisplay =
  | "table"
  | "kanban"
  | "calendar"
  | "timeline"
  | "chart"
  | "workload";

export interface ViewConfig {
  filters: FilterGroup[];
  sorts: SortConfig[];
  hiddenColumns: string[];
  columnOrder: string[];
  display?: BoardDisplay;
}

export interface FilterGroup {
  operator: "AND" | "OR";
  conditions: FilterCondition[];
}

export interface FilterCondition {
  columnId: string;
  operator: "equals" | "not_equals" | "contains" | "not_contains" | "gt" | "gte" | "lt" | "lte" | "isEmpty" | "isNotEmpty";
  value: unknown;
}

export interface SortConfig {
  columnId: string;
  direction: "asc" | "desc";
}

/**
 * Get all views for a board (own private + shared)
 */
export async function getBoardViews(boardId: string): Promise<BoardView[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_views")
    .select("*")
    .eq("board_id", boardId)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching board views:", error);
    return [];
  }

  return data;
}

/**
 * Get a single view by ID
 */
export async function getView(viewId: string): Promise<BoardView | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_views")
    .select("*")
    .eq("id", viewId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Create a new view
 */
export async function createView(
  boardId: string,
  name: string,
  config: ViewConfig,
  visibility: "private" | "shared" = "private"
): Promise<{ success: boolean; data?: BoardView; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data, error } = await supabase
    .from("board_views")
    .insert({
      board_id: boardId,
      name,
      owner_id: user.id,
      visibility,
      config: config as unknown as Json,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data };
}

/**
 * Update a view
 */
export async function updateView(
  viewId: string,
  updates: {
    name?: string;
    config?: ViewConfig;
    visibility?: "private" | "shared";
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const updateData: Record<string, unknown> = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.visibility !== undefined) updateData.visibility = updates.visibility;
  if (updates.config !== undefined) updateData.config = updates.config;

  const { error } = await supabase
    .from("board_views")
    .update(updateData)
    .eq("id", viewId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a view
 */
export async function deleteView(viewId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_views")
    .delete()
    .eq("id", viewId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Apply filters to items in-memory (client-side filtering)
 */
export function applyFilters<T>(
  items: T[],
  filters: FilterGroup[],
  getCellValue: (item: T, columnId: string) => unknown
): T[] {
  if (filters.length === 0) return items;

  return items.filter((item) => {
    return filters.every((group) => {
      if (group.conditions.length === 0) return true;

      const results = group.conditions.map((condition) => {
        const value = getCellValue(item, condition.columnId);
        return evaluateCondition(value, condition.operator, condition.value);
      });

      return group.operator === "AND"
        ? results.every(Boolean)
        : results.some(Boolean);
    });
  });
}

function valuesEqual(cellValue: unknown, filterValue: unknown): boolean {
  if (cellValue === filterValue) return true;
  if (cellValue == null || filterValue == null) return false;
  if (typeof cellValue === "boolean" || typeof filterValue === "boolean") {
    return String(cellValue) === String(filterValue);
  }
  if (typeof cellValue === "number" || typeof filterValue === "number") {
    const cellNumber = Number(cellValue);
    const filterNumber = Number(filterValue);
    return Number.isFinite(cellNumber) && Number.isFinite(filterNumber) && cellNumber === filterNumber;
  }
  return String(cellValue).toLowerCase() === String(filterValue).toLowerCase();
}

/**
 * Evaluate a single filter condition
 */
function evaluateCondition(
  cellValue: unknown,
  operator: FilterCondition["operator"],
  filterValue: unknown
): boolean {
  switch (operator) {
    case "equals":
      return valuesEqual(cellValue, filterValue);
    case "not_equals":
      return !valuesEqual(cellValue, filterValue);
    case "contains":
      return String(cellValue).toLowerCase().includes(String(filterValue).toLowerCase());
    case "not_contains":
      return !String(cellValue).toLowerCase().includes(String(filterValue).toLowerCase());
    case "gt":
      return Number(cellValue) > Number(filterValue);
    case "gte":
      return Number(cellValue) >= Number(filterValue);
    case "lt":
      return Number(cellValue) < Number(filterValue);
    case "lte":
      return Number(cellValue) <= Number(filterValue);
    case "isEmpty":
      return cellValue === null || cellValue === undefined || cellValue === "";
    case "isNotEmpty":
      return cellValue !== null && cellValue !== undefined && cellValue !== "";
    default:
      return true;
  }
}

/**
 * Apply sorts to items in-memory
 */
export function applySorts<T>(
  items: T[],
  sorts: SortConfig[],
  getCellValue: (item: T, columnId: string) => unknown
): T[] {
  if (sorts.length === 0) return items;

  return [...items].sort((a, b) => {
    for (const sort of sorts) {
      const aVal = getCellValue(a, sort.columnId);
      const bVal = getCellValue(b, sort.columnId);

      let comparison = 0;

      if (aVal === null || aVal === undefined) {
        comparison = 1;
      } else if (bVal === null || bVal === undefined) {
        comparison = -1;
      } else if (typeof aVal === "number" && typeof bVal === "number") {
        comparison = aVal - bVal;
      } else {
        comparison = String(aVal).localeCompare(String(bVal));
      }

      if (comparison !== 0) {
        return sort.direction === "asc" ? comparison : -comparison;
      }
    }
    return 0;
  });
}

/**
 * Parse view config from JSON
 */
export function parseViewConfig(config: Json): ViewConfig {
  const parsed = config as Record<string, unknown>;
  return {
    filters: (parsed.filters as FilterGroup[]) || [],
    sorts: (parsed.sorts as SortConfig[]) || [],
    hiddenColumns: (parsed.hiddenColumns as string[]) || [],
    columnOrder: (parsed.columnOrder as string[]) || [],
    display: isBoardDisplay(parsed.display) ? parsed.display : undefined,
  };
}

export function emptyViewConfig(display?: BoardDisplay): ViewConfig {
  return {
    filters: [],
    sorts: [],
    hiddenColumns: [],
    columnOrder: [],
    display,
  };
}

export function isBoardDisplay(value: unknown): value is BoardDisplay {
  return (
    value === "table" ||
    value === "kanban" ||
    value === "calendar" ||
    value === "timeline" ||
    value === "chart" ||
    value === "workload"
  );
}

export function boardDisplayPath(
  workspaceId: string,
  boardId: string,
  display: BoardDisplay
): string {
  const base = `/workspaces/${workspaceId}/boards/${boardId}`;
  if (display === "table") return base;
  return `${base}/${display}`;
}

