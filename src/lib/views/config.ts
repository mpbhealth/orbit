import type { Json } from "@/types/database.types";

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
  operator:
    | "equals"
    | "not_equals"
    | "contains"
    | "not_contains"
    | "gt"
    | "gte"
    | "lt"
    | "lte"
    | "isEmpty"
    | "isNotEmpty";
  value: unknown;
}

export interface SortConfig {
  columnId: string;
  direction: "asc" | "desc";
}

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
