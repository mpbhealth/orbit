import { comparableCellValue } from "@/lib/columns";
import { evaluateItemFormula } from "@/lib/formulas/item";
import {
  applyFilters,
  applySorts,
  type ColorRule,
  type ViewConfig,
} from "@/lib/views/config";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, Profile } from "@/types/database.types";

export function itemComparableValue(
  item: ItemWithCells,
  columnId: string,
  columns: BoardColumn[]
): unknown {
  const column = columns.find((entry) => entry.id === columnId);
  if (!column) return null;
  if (column.type === "formula") {
    return evaluateItemFormula(item, column, columns);
  }
  return comparableCellValue(column.type, item.cells[columnId]?.value);
}

const SEARCHABLE_TYPES = new Set(["text", "long_text", "email", "phone", "link", "formula"]);

function matchesSearch(
  item: ItemWithCells,
  query: string,
  columns: BoardColumn[]
): boolean {
  if (item.name.toLowerCase().includes(query)) return true;
  for (const column of columns) {
    if (!SEARCHABLE_TYPES.has(column.type)) continue;
    const value = itemComparableValue(item, column.id, columns);
    if (value != null && String(value).toLowerCase().includes(query)) {
      return true;
    }
  }
  return false;
}

function matchesPerson(item: ItemWithCells, userId: string, columns: BoardColumn[]): boolean {
  if (item.assignee_id === userId) return true;
  return columns.some((column) => {
    if (column.type !== "person") return false;
    return comparableCellValue("person", item.cells[column.id]?.value) === userId;
  });
}

export function applyViewToItems(
  items: ItemWithCells[],
  config: ViewConfig,
  columns: BoardColumn[]
): ItemWithCells[] {
  const getValue = (item: ItemWithCells, columnId: string) =>
    itemComparableValue(item, columnId, columns);

  let next = applyFilters(items, config.filters, getValue);

  const query = config.search?.trim().toLowerCase();
  if (query) {
    next = next.filter((item) => matchesSearch(item, query, columns));
  }

  if (config.personFilter) {
    next = next.filter((item) => matchesPerson(item, config.personFilter as string, columns));
  }

  return applySorts(next, config.sorts, getValue);
}

export function rowColorForItem(
  item: ItemWithCells,
  columns: BoardColumn[],
  rules?: ColorRule[]
): string | null {
  if (!rules?.length) return null;
  for (const rule of rules) {
    const value = itemComparableValue(item, rule.columnId, columns);
    if (rule.operator === "equals" && String(value ?? "") === String(rule.value ?? "")) {
      return rule.color;
    }
    if (rule.operator === "gt" && Number(value) > Number(rule.value)) {
      return rule.color;
    }
    if (rule.operator === "lt" && Number(value) < Number(rule.value)) {
      return rule.color;
    }
  }
  return null;
}

export function visibleColumnsForView(
  columns: BoardColumn[],
  config: ViewConfig
): BoardColumn[] {
  const hidden = new Set(config.hiddenColumns);
  const visible = columns.filter((column) => !hidden.has(column.id));

  if (config.columnOrder.length === 0) {
    return visible;
  }

  return [...visible].sort((a, b) => {
    const aIndex = config.columnOrder.indexOf(a.id);
    const bIndex = config.columnOrder.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return a.position - b.position;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
}

export function statusCountsFromItems(
  items: ItemWithCells[],
  columns: BoardColumn[]
): Array<{ status: string; count: number; color?: string }> {
  const statusColumn = columns.find((column) => column.type === "status");
  const options =
    statusColumn &&
    statusColumn.config &&
    typeof statusColumn.config === "object" &&
    !Array.isArray(statusColumn.config)
      ? ((statusColumn.config as { options?: Array<{ id: string; label: string; color?: string }> })
          .options ?? [])
      : [];

  const labels = new Map(options.map((option) => [option.id, option]));
  const counts = new Map<string, { status: string; count: number; color?: string }>();

  for (const item of items) {
    const optionId = statusColumn
      ? (item.cells[statusColumn.id]?.value as { optionId?: string } | undefined)?.optionId
      : undefined;
    const option = optionId ? labels.get(optionId) : undefined;
    const key = option?.label || (optionId ? optionId : "No status");
    const current = counts.get(key) || { status: key, count: 0, color: option?.color };
    current.count += 1;
    counts.set(key, current);
  }

  return Array.from(counts.values()).sort((a, b) => b.count - a.count);
}

export function assigneeCountsFromItems(
  items: ItemWithCells[],
  members: Profile[]
): Array<{ assignee: string; count: number }> {
  const names = new Map(members.map((member) => [member.id, member.full_name || "Unknown"]));
  const counts = new Map<string, number>();

  for (const item of items) {
    const key = item.assignee_id
      ? names.get(item.assignee_id) || "Unknown"
      : "Unassigned";
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([assignee, count]) => ({ assignee, count }))
    .sort((a, b) => b.count - a.count);
}

export function workloadFromItems(
  items: ItemWithCells[],
  members: Profile[]
): Array<{
  id: string;
  name: string;
  avatarUrl: string | null;
  itemCount: number;
  estimatedMinutes: number;
  overdueCount: number;
}> {
  const today = new Date().toISOString().slice(0, 10);
  const rows = members.map((member) => ({
    id: member.id,
    name: member.full_name || "Unknown",
    avatarUrl: member.avatar_url,
    itemCount: 0,
    estimatedMinutes: 0,
    overdueCount: 0,
  }));
  const byId = new Map(rows.map((row) => [row.id, row]));

  for (const item of items) {
    if (!item.assignee_id || !byId.has(item.assignee_id)) continue;
    const row = byId.get(item.assignee_id)!;
    row.itemCount += 1;
    row.estimatedMinutes += item.estimated_minutes || 0;
    if (item.due_date && item.due_date < today) {
      row.overdueCount += 1;
    }
  }

  return rows.sort((a, b) => b.itemCount - a.itemCount);
}
