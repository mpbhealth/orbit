import { itemIsCompleted, itemIsPending, type StatusCell } from "@/lib/columns";

export const STATION_QUEUE_DISPLAY_LIMIT = 40;

export type StationQueueKind = "unassigned" | "overdue" | "pending" | "signal";

export type StationQueueRow = {
  id: string;
  kind: StationQueueKind;
  title: string;
  subtitle: string;
  href: string;
  timestamp?: string;
  dueDate?: string | null;
  claimable: boolean;
  itemId?: string;
  priority?: "high" | "medium" | "low";
};

export type StationQueueCounts = {
  all: number;
  unassigned: number;
  overdue: number;
  pending: number;
  signal: number;
};

export function queuePriority(dueDate: string | null, today = new Date().toISOString().slice(0, 10)): "high" | "medium" | "low" {
  if (!dueDate) return "low";
  if (dueDate < today) return "high";
  if (dueDate === today) return "medium";
  return "low";
}

export function classifyStationItem(
  item: {
    assignee_id: string | null;
    due_date: string | null;
    item_cells?: StatusCell[] | null;
  },
  today = new Date().toISOString().slice(0, 10)
): { completed: boolean; unassigned: boolean; overdue: boolean; pending: boolean } {
  const completed = itemIsCompleted(item.item_cells);
  if (completed) {
    return { completed: true, unassigned: false, overdue: false, pending: false };
  }
  return {
    completed: false,
    unassigned: !item.assignee_id,
    overdue: Boolean(item.due_date && item.due_date < today),
    pending: itemIsPending(item.item_cells),
  };
}

export function sortQueueRows(rows: StationQueueRow[]): StationQueueRow[] {
  return [...rows].sort((left, right) => {
    const leftDue = left.dueDate || "9999-12-31";
    const rightDue = right.dueDate || "9999-12-31";
    if (leftDue !== rightDue) return leftDue < rightDue ? -1 : 1;
    return left.title.localeCompare(right.title);
  });
}

export function uniqueQueueRows(rows: StationQueueRow[]): StationQueueRow[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = row.itemId ?? row.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function stationQueueCounts(
  buckets: Omit<Record<StationQueueKind, StationQueueRow[]>, "signal"> & { signal: StationQueueRow[] }
): StationQueueCounts {
  const unique = uniqueQueueRows([
    ...buckets.overdue,
    ...buckets.unassigned,
    ...buckets.pending,
    ...buckets.signal,
  ]);
  return {
    all: unique.length,
    unassigned: buckets.unassigned.length,
    overdue: buckets.overdue.length,
    pending: buckets.pending.length,
    signal: buckets.signal.length,
  };
}
