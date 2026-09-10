import { comparableCellValue } from "@/lib/columns";
import type { ItemWithCells, StatusOption } from "@/types/app.types";
import type { BoardColumn, BoardGroup, Profile } from "@/types/database.types";

export interface DisplayGroup {
  id: string;
  name: string;
  color: string | null;
  isVirtual: boolean;
  sourceGroupId?: string;
  items: ItemWithCells[];
}

const EMPTY_COLOR = "#6b7280";

function columnOptions(column: BoardColumn): StatusOption[] {
  if (!column.config || typeof column.config !== "object" || Array.isArray(column.config)) {
    return [];
  }
  const options = (column.config as { options?: StatusOption[] }).options;
  return Array.isArray(options) ? options : [];
}

export function canGroupByColumn(column: BoardColumn): boolean {
  return (
    column.type === "status" ||
    column.type === "dropdown" ||
    column.type === "person" ||
    column.type === "date"
  );
}

export function groupItemsForView(
  items: ItemWithCells[],
  storedGroups: BoardGroup[],
  columns: BoardColumn[],
  members: Profile[],
  groupByColumnId?: string | null
): DisplayGroup[] {
  const column = groupByColumnId
    ? columns.find((entry) => entry.id === groupByColumnId)
    : undefined;

  if (!column || !canGroupByColumn(column)) {
    return storedGroups.map((group) => ({
      id: group.id,
      name: group.name,
      color: group.color,
      isVirtual: false,
      sourceGroupId: group.id,
      items: items.filter((item) => item.group_id === group.id),
    }));
  }

  if (column.type === "status" || column.type === "dropdown") {
    const options = columnOptions(column);
    const buckets = new Map<string, DisplayGroup>();
    for (const option of options) {
      buckets.set(option.id, {
        id: `${column.id}:${option.id}`,
        name: option.label,
        color: option.color || EMPTY_COLOR,
        isVirtual: true,
        items: [],
      });
    }
    const empty: DisplayGroup = {
      id: `${column.id}:__empty__`,
      name: "No value",
      color: EMPTY_COLOR,
      isVirtual: true,
      items: [],
    };

    for (const item of items) {
      const optionId = comparableCellValue(column.type, item.cells[column.id]?.value);
      const bucket = typeof optionId === "string" ? buckets.get(optionId) : undefined;
      (bucket ?? empty).items.push(item);
    }

    return [...buckets.values(), empty].filter(
      (group) => group.items.length > 0 || !group.id.endsWith(":__empty__")
    );
  }

  if (column.type === "person") {
    const buckets = new Map<string, DisplayGroup>();
    for (const member of members) {
      buckets.set(member.id, {
        id: `${column.id}:${member.id}`,
        name: member.full_name || "Unknown",
        color: EMPTY_COLOR,
        isVirtual: true,
        items: [],
      });
    }
    const empty: DisplayGroup = {
      id: `${column.id}:__empty__`,
      name: "Unassigned",
      color: EMPTY_COLOR,
      isVirtual: true,
      items: [],
    };

    for (const item of items) {
      const userId =
        (comparableCellValue("person", item.cells[column.id]?.value) as string | null) ||
        item.assignee_id;
      const bucket = userId ? buckets.get(userId) : undefined;
      (bucket ?? empty).items.push(item);
    }

    return [...buckets.values(), empty].filter((group) => group.items.length > 0);
  }

  const byDate = new Map<string, DisplayGroup>();
  const empty: DisplayGroup = {
    id: `${column.id}:__empty__`,
    name: "No date",
    color: EMPTY_COLOR,
    isVirtual: true,
    items: [],
  };

  for (const item of items) {
    const value = comparableCellValue("date", item.cells[column.id]?.value);
    const key = typeof value === "string" && value ? value.slice(0, 10) : "";
    if (!key) {
      empty.items.push(item);
      continue;
    }
    const existing = byDate.get(key);
    if (existing) {
      existing.items.push(item);
    } else {
      byDate.set(key, {
        id: `${column.id}:${key}`,
        name: key,
        color: EMPTY_COLOR,
        isVirtual: true,
        items: [item],
      });
    }
  }

  return [...Array.from(byDate.values()).sort((a, b) => a.name.localeCompare(b.name)), empty].filter(
    (group) => group.items.length > 0
  );
}

export function statusMixForItems(
  items: ItemWithCells[],
  columns: BoardColumn[]
): Array<{ id: string; label: string; color: string; count: number }> {
  const statusColumn = columns.find((column) => column.type === "status");
  if (!statusColumn) return [];

  const options = columnOptions(statusColumn);
  const labels = new Map(options.map((option) => [option.id, option]));
  const counts = new Map<string, { id: string; label: string; color: string; count: number }>();

  for (const item of items) {
    const optionId = comparableCellValue("status", item.cells[statusColumn.id]?.value);
    const option = typeof optionId === "string" ? labels.get(optionId) : undefined;
    const key = option?.id || "__empty__";
    const current = counts.get(key) || {
      id: key,
      label: option?.label || "Empty",
      color: option?.color || EMPTY_COLOR,
      count: 0,
    };
    current.count += 1;
    counts.set(key, current);
  }

  return Array.from(counts.values());
}

export function numberSummariesForItems(
  items: ItemWithCells[],
  columns: BoardColumn[]
): Array<{ columnId: string; name: string; sum: number }> {
  return columns
    .filter((column) => column.type === "number")
    .map((column) => {
      let sum = 0;
      for (const item of items) {
        const value = comparableCellValue("number", item.cells[column.id]?.value);
        if (typeof value === "number") sum += value;
      }
      return { columnId: column.id, name: column.name, sum };
    });
}
