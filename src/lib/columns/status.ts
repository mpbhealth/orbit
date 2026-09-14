function columnOptions(config: unknown): Array<{ id: string; label: string }> {
  if (!config || typeof config !== "object" || Array.isArray(config)) return [];
  const options = (config as { options?: Array<{ id: string; label: string }> }).options;
  return Array.isArray(options) ? options : [];
}

export function statusTextFromCell(value: unknown, config?: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value.toLowerCase();
  if (typeof value !== "object" || Array.isArray(value)) return "";

  const record = value as Record<string, unknown>;
  const optionId = record.optionId ? String(record.optionId) : "";
  const label =
    columnOptions(config).find((option) => option.id === optionId)?.label ||
    (record.label ? String(record.label) : "") ||
    (record.value ? String(record.value) : "") ||
    optionId;

  return `${optionId} ${label}`.trim().toLowerCase();
}

export function isCompletedStatus(value: unknown, config?: unknown): boolean {
  const text = statusTextFromCell(value, config);
  return ["done", "complete", "completed", "closed"].some((token) => text.includes(token));
}

const PENDING_STATUS_TOKENS = [
  "pending",
  "todo",
  "to do",
  "to_do",
  "in_progress",
  "in progress",
  "in-progress",
  "waiting",
  "wait-for-info",
  "working-on-it",
  "working on it",
  "not-started",
  "not started",
  "stuck",
  "on-hold",
  "on hold",
];

const NON_WORKFLOW_STATUS_NAMES = [
  "priority",
  "department",
  "channel",
  "category",
  "platform",
  "recurring",
  "source",
  "task type",
  "meeting type",
];

export function isPendingStatusText(value: unknown, config?: unknown): boolean {
  if (isCompletedStatus(value, config)) return false;
  const text = statusTextFromCell(value, config);
  return PENDING_STATUS_TOKENS.some((token) => text.includes(token));
}

export function isWorkflowStatusColumn(column: {
  key?: string | null;
  name?: string | null;
  type?: string | null;
} | null | undefined): boolean {
  if (!column) return false;
  const type = (column.type ?? "").toLowerCase();
  const key = (column.key ?? "").toLowerCase();
  const name = (column.name ?? "").toLowerCase().trim();
  if (type !== "status" && key !== "status" && !name.includes("status") && name !== "pending") {
    return false;
  }
  if (NON_WORKFLOW_STATUS_NAMES.includes(name)) return false;
  if (NON_WORKFLOW_STATUS_NAMES.some((token) => name === token || name.endsWith(` ${token}`))) {
    return false;
  }
  return name.includes("status") || name === "pending" || key === "status" || !name;
}

export function isApprovalNeededStatus(value: unknown, config?: unknown): boolean {
  const text = statusTextFromCell(value, config);
  return text.includes("approv");
}

export type StatusCell = {
  value: unknown;
  board_columns?:
    | { key?: string; name?: string; type?: string; config?: unknown }
    | Array<{ key?: string; name?: string; type?: string; config?: unknown }>
    | null;
};

function columnFromCell(cell: StatusCell) {
  return Array.isArray(cell.board_columns) ? cell.board_columns[0] : cell.board_columns;
}

export function primaryStatusCell(cells: StatusCell[] | null | undefined): {
  value: unknown;
  config?: unknown;
} | null {
  const workflow = (cells ?? [])
    .map((cell) => ({ value: cell.value, column: columnFromCell(cell) }))
    .filter((entry) => isWorkflowStatusColumn(entry.column));
  if (workflow.length === 0) return null;
  const preferred =
    workflow.find((entry) => (entry.column?.name ?? "").toLowerCase().includes("status")) ??
    workflow[0];
  return { value: preferred.value, config: preferred.column?.config };
}

export function statusLabelFromCells(cells: StatusCell[] | null | undefined): string {
  const primary = primaryStatusCell(cells);
  if (!primary) return "";
  return statusTextFromCell(primary.value, primary.config);
}

export function itemIsCompleted(cells: StatusCell[] | null | undefined): boolean {
  const primary = primaryStatusCell(cells);
  if (!primary) return false;
  return isCompletedStatus(primary.value, primary.config);
}

export function itemIsPending(cells: StatusCell[] | null | undefined): boolean {
  const primary = primaryStatusCell(cells);
  if (!primary) return false;
  return isPendingStatusText(primary.value, primary.config);
}
