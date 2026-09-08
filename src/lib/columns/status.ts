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

export function isPendingStatusText(value: unknown, config?: unknown): boolean {
  if (isCompletedStatus(value, config)) return false;
  const text = statusTextFromCell(value, config);
  return ["pending", "todo", "to do", "to_do", "in_progress", "in progress", "waiting"].some(
    (token) => text.includes(token)
  );
}
