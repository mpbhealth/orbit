import type { ColumnType } from "./types";
import { isClearCellValue } from "./validate";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

/**
 * Flatten a cell JSON value for in-memory filter/sort.
 */
export function comparableCellValue(type: ColumnType, value: unknown): unknown {
  if (isClearCellValue(type, value)) return null;

  const record = asRecord(value);
  if (!record) return null;

  switch (type) {
    case "text":
    case "long_text":
    case "email":
    case "phone":
    case "date":
    case "hour":
    case "week":
    case "formula":
    case "mirror":
      return record.value == null ? null : String(record.value);
    case "number":
    case "rating": {
      const numeric = Number(record.value);
      return Number.isFinite(numeric) ? numeric : null;
    }
    case "status":
    case "dropdown":
      return record.optionId ? String(record.optionId) : null;
    case "person":
      return record.userId ? String(record.userId) : null;
    case "checkbox":
      return Boolean(record.checked);
    case "tags":
      return Array.isArray(record.optionIds) ? record.optionIds.join(",") : null;
    case "link":
      return record.url ? String(record.url) : null;
    case "file": {
      if (!Array.isArray(record.files) || record.files.length === 0) return null;
      return record.files
        .map((file) => {
          if (!file || typeof file !== "object") return "";
          const row = file as Record<string, unknown>;
          return String(row.name || row.url || "");
        })
        .filter(Boolean)
        .join(" ");
    }
    case "timeline":
      return record.start ? String(record.start) : record.end ? String(record.end) : null;
    case "location":
      return record.text ? String(record.text) : record.value ? String(record.value) : null;
    case "connect":
      return record.name ? String(record.name) : record.itemId ? String(record.itemId) : null;
    case "doc":
      return record.title ? String(record.title) : record.docId ? String(record.docId) : null;
    default:
      return null;
  }
}
