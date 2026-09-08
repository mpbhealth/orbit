export type KernelColumn = {
  id: string;
  type: string;
  key: string;
  name: string;
};

export type KernelPatch = {
  assignee_id?: string | null;
  due_date?: string | null;
  start_date?: string | null;
};

function haystack(column: KernelColumn): string {
  return `${column.key} ${column.name}`.toLowerCase();
}

export function pickAssigneeColumn(columns: KernelColumn[]): KernelColumn | undefined {
  const people = columns.filter((column) => column.type === "person");
  return (
    people.find((column) => /^(assignee|owner|person)$/i.test(column.key)) ||
    people.find((column) => /assignee|owner|person/.test(haystack(column))) ||
    people[0]
  );
}

export function pickDueColumn(columns: KernelColumn[]): KernelColumn | undefined {
  const dates = columns.filter((column) => column.type === "date");
  return (
    dates.find((column) => /due|deadline/.test(haystack(column))) ||
    (dates.length === 1 ? dates[0] : undefined)
  );
}

export function pickStartColumn(columns: KernelColumn[]): KernelColumn | undefined {
  const dates = columns.filter((column) => column.type === "date");
  return dates.find((column) => /start/.test(haystack(column)));
}

export function pickTimelineColumn(columns: KernelColumn[]): KernelColumn | undefined {
  return columns.find((column) => column.type === "timeline");
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

export function kernelPatchFromCell(column: KernelColumn, value: unknown): KernelPatch {
  const record = asRecord(value);

  if (column.type === "person") {
    return { assignee_id: record.userId ? String(record.userId) : null };
  }

  if (column.type === "timeline") {
    const start = record.start ? String(record.start) : null;
    const end = record.end ? String(record.end) : start;
    return { start_date: start, due_date: end };
  }

  if (column.type === "date") {
    const date = record.value ? String(record.value) : null;
    if (pickStartColumn([column])) {
      return { start_date: date };
    }
    return { due_date: date };
  }

  return {};
}

export function cellValueForAssignee(userId: string | null): { userId?: string } {
  return userId ? { userId } : {};
}

export function cellValueForDate(date: string | null): { value?: string } {
  return date ? { value: date } : {};
}

export function cellValueForTimeline(
  start: string | null,
  end: string | null
): { start?: string; end?: string } {
  return {
    start: start || undefined,
    end: end || undefined,
  };
}
