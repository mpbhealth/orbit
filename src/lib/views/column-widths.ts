import type { BoardColumn } from "@/types/database.types";
import { ITEM_WIDTH_KEY } from "@/lib/views/config";

const ITEM_DEFAULT = 360;
const ITEM_MIN = 220;
const ITEM_MAX = 640;

const COMPACT_DEFAULT = 200;
const COMPACT_MIN = 140;
const COMPACT_MAX = 420;

const TEXT_DEFAULT = 220;
const TEXT_MIN = 160;
const TEXT_MAX = 560;

const COMPACT_TYPES = new Set([
  "status",
  "person",
  "date",
  "checkbox",
  "dropdown",
  "hour",
  "week",
  "rating",
]);

export type WidthColumnType = BoardColumn["type"] | typeof ITEM_WIDTH_KEY;

export function defaultColumnWidth(type?: WidthColumnType): number {
  if (type === ITEM_WIDTH_KEY) return ITEM_DEFAULT;
  if (type && COMPACT_TYPES.has(type)) return COMPACT_DEFAULT;
  return TEXT_DEFAULT;
}

export function columnWidthBounds(type?: WidthColumnType): { min: number; max: number } {
  if (type === ITEM_WIDTH_KEY) return { min: ITEM_MIN, max: ITEM_MAX };
  if (type && COMPACT_TYPES.has(type)) return { min: COMPACT_MIN, max: COMPACT_MAX };
  return { min: TEXT_MIN, max: TEXT_MAX };
}

export function clampColumnWidth(width: number, type?: WidthColumnType): number {
  const { min, max } = columnWidthBounds(type);
  return Math.round(Math.min(max, Math.max(min, width)));
}

export function resolveColumnWidth(
  columnId: string,
  type: WidthColumnType,
  widths?: Record<string, number>
): number {
  const stored = widths?.[columnId];
  if (typeof stored === "number" && Number.isFinite(stored)) {
    return clampColumnWidth(stored, type);
  }
  return defaultColumnWidth(type);
}

export const CHECKBOX_COLUMN_WIDTH = 48;

export function splitPinnedColumns<T extends { id: string }>(
  columns: T[],
  pinnedIds: string[]
): { pinned: T[]; rest: T[] } {
  const pinnedSet = new Set(pinnedIds);
  return {
    pinned: columns.filter((column) => pinnedSet.has(column.id)),
    rest: columns.filter((column) => !pinnedSet.has(column.id)),
  };
}

export function tableGridMinWidth(
  itemWidth: number,
  columnWidths: number[],
  includeAddColumn = false
): number {
  return (
    CHECKBOX_COLUMN_WIDTH +
    itemWidth +
    columnWidths.reduce((sum, width) => sum + width, 0) +
    (includeAddColumn ? CHECKBOX_COLUMN_WIDTH : 0)
  );
}

export function pinnedColumnOffsets(
  pinnedColumns: { id: string }[],
  widths: Record<string, number>,
  itemWidth: number
): Record<string, number> {
  let left = CHECKBOX_COLUMN_WIDTH + itemWidth;
  const offsets: Record<string, number> = {};
  for (const column of pinnedColumns) {
    offsets[column.id] = left;
    left += widths[column.id] ?? defaultColumnWidth();
  }
  return offsets;
}
