import { validateCellValue, type ColumnOption, type ColumnType } from "@/lib/columns";
import type { Json } from "@/types/database.types";
import type { Profile } from "@/types/database.types";

export function columnOptions(config: unknown): ColumnOption[] {
  if (!config || typeof config !== "object" || Array.isArray(config)) return [];
  const options = (config as { options?: ColumnOption[] }).options;
  return Array.isArray(options) ? options : [];
}

export function displayCellText(
  type: ColumnType,
  value: unknown,
  config: unknown,
  members: Profile[] = []
): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const record = value as Record<string, unknown>;

  switch (type) {
    case "text":
    case "long_text":
    case "email":
    case "phone":
    case "date":
    case "hour":
    case "week":
    case "formula":
      return record.value == null ? "" : String(record.value);
    case "number":
    case "rating":
      return record.value == null || record.value === "" ? "" : String(record.value);
    case "status":
    case "dropdown": {
      const optionId = record.optionId ? String(record.optionId) : "";
      return columnOptions(config).find((option) => option.id === optionId)?.label || optionId;
    }
    case "tags": {
      const ids = Array.isArray(record.optionIds) ? record.optionIds.map(String) : [];
      const labels = columnOptions(config);
      return ids
        .map((id) => labels.find((option) => option.id === id)?.label || id)
        .join(", ");
    }
    case "person": {
      const userId = record.userId ? String(record.userId) : "";
      if (!userId) return "";
      return members.find((member) => member.id === userId)?.full_name || userId;
    }
    case "checkbox":
      return record.checked ? "true" : "false";
    case "link": {
      const url = record.url ? String(record.url) : "";
      const text = record.text ? String(record.text) : "";
      if (text && url && text !== url) return `${text}|${url}`;
      return url;
    }
    case "file": {
      if (!Array.isArray(record.files)) return "";
      return record.files
        .map((file) => {
          if (!file || typeof file !== "object") return "";
          const row = file as Record<string, unknown>;
          const name = String(row.name || "");
          const url = String(row.url || "");
          if (name && url && name !== url) return `${name}|${url}`;
          return url;
        })
        .filter(Boolean)
        .join("; ");
    }
    case "timeline": {
      const start = record.start ? String(record.start) : "";
      const end = record.end ? String(record.end) : "";
      if (start && end) return `${start} / ${end}`;
      return start || end;
    }
    case "location":
      return record.text ? String(record.text) : record.value ? String(record.value) : "";
    default:
      return "";
  }
}

export function csvTextToCellJson(
  type: ColumnType,
  raw: string,
  config: Record<string, unknown>,
  members: Profile[] = []
): { ok: true; value: Json } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) {
    return { ok: true, value: {} };
  }

  switch (type) {
    case "text":
    case "long_text":
    case "email":
    case "phone":
      return validateCellValue(type, { value: text }, config);
    case "number":
    case "rating": {
      const numeric = Number(text);
      if (!Number.isFinite(numeric)) {
        return { ok: false, error: "Enter a valid number" };
      }
      return validateCellValue(type, { value: numeric }, config);
    }
    case "date": {
      const date = parseFlexibleDate(text);
      if (!date) return { ok: false, error: "Enter a valid date" };
      return validateCellValue(type, { value: date }, config);
    }
    case "timeline": {
      const range = parseTimelineRange(text);
      if (!range) return { ok: false, error: "Enter a valid timeline" };
      return validateCellValue(type, range, config);
    }
    case "status":
    case "dropdown": {
      const option = matchOption(text, columnOptions(config));
      if (!option) return { ok: false, error: `Unknown option: ${text}` };
      return validateCellValue(type, { optionId: option.id }, config);
    }
    case "tags": {
      const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
      const optionIds: string[] = [];
      for (const part of parts) {
        const option = matchOption(part, columnOptions(config));
        if (!option) return { ok: false, error: `Unknown tag: ${part}` };
        optionIds.push(option.id);
      }
      return validateCellValue(type, { optionIds }, config);
    }
    case "person": {
      const member = matchMember(text, members);
      if (!member) return { ok: false, error: `Unknown person: ${text}` };
      return validateCellValue(type, { userId: member.id }, config);
    }
    case "checkbox":
      return validateCellValue(type, { checked: isTruthy(text) }, config);
    case "link": {
      const [left, right] = splitOnce(text, "|");
      if (right) {
        return validateCellValue(type, { text: left, url: right }, config);
      }
      return validateCellValue(type, { url: left }, config);
    }
    case "file": {
      const files = text
        .split(";")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          const [left, right] = splitOnce(part, "|");
          if (right) return { name: left, url: right };
          return { name: left, url: left };
        });
      return validateCellValue(type, { files }, config);
    }
    case "hour":
      return validateCellValue(type, { value: text }, config);
    case "week":
      return validateCellValue(type, { value: normalizeWeek(text) }, config);
    case "location":
      return validateCellValue(type, { text }, config);
    case "formula":
      return validateCellValue(type, { value: text }, config);
    default:
      return { ok: false, error: "Unsupported column type" };
  }
}

function matchOption(text: string, options: ColumnOption[]): ColumnOption | undefined {
  const needle = text.toLowerCase();
  return (
    options.find((option) => option.id.toLowerCase() === needle) ||
    options.find((option) => option.label.toLowerCase() === needle)
  );
}

function matchMember(text: string, members: Profile[]): Profile | undefined {
  const needle = text.toLowerCase();
  return (
    members.find((member) => member.id.toLowerCase() === needle) ||
    members.find((member) => (member.full_name || "").toLowerCase() === needle)
  );
}

function isTruthy(text: string): boolean {
  return ["true", "yes", "y", "1", "checked", "x"].includes(text.toLowerCase());
}

function splitOnce(text: string, delimiter: string): [string, string] {
  const index = text.indexOf(delimiter);
  if (index === -1) return [text, ""];
  return [text.slice(0, index).trim(), text.slice(index + delimiter.length).trim()];
}

function parseTimelineRange(text: string): { start?: string; end?: string } | null {
  const isoPair = text.match(
    /^(\d{4}-\d{2}-\d{2})\s*(?:\/|,|–|—|-)\s*(\d{4}-\d{2}-\d{2})$/
  );
  if (isoPair) return { start: isoPair[1], end: isoPair[2] };

  const usPair = text.match(
    /^(\d{1,2}\/\d{1,2}\/\d{4})\s*(?:\/|,|–|—|-)\s*(\d{1,2}\/\d{1,2}\/\d{4})$/
  );
  if (usPair) {
    const start = parseFlexibleDate(usPair[1]);
    const end = parseFlexibleDate(usPair[2]);
    if (!start || !end) return null;
    return { start, end };
  }

  const single = parseFlexibleDate(text);
  return single ? { start: single } : null;
}

function normalizeWeek(text: string): string {
  const trimmed = text.trim();
  if (/^\d{4}-W\d{2}$/.test(trimmed)) return trimmed;
  const date = parseFlexibleDate(trimmed);
  if (!date) return trimmed;
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return trimmed;
  const jan1 = new Date(parsed.getFullYear(), 0, 1);
  const week = Math.ceil(((parsed.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7);
  return `${parsed.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function parseFlexibleDate(text: string): string | null {
  const trimmed = text.trim();
  const iso = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (iso) return iso[1];
  const us = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (us) {
    const month = us[1].padStart(2, "0");
    const day = us[2].padStart(2, "0");
    return `${us[3]}-${month}-${day}`;
  }
  return null;
}
