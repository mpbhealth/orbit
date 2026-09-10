import { z } from "zod";
import type { Json } from "@/types/database.types";
import { parseFormula } from "@/lib/formulas/evaluate";
import { defaultConfigForType, isColumnType } from "./registry";
import { COLUMN_PLATFORM_NEW_TYPES_ENABLED, PLATFORM_COLUMN_TYPES, type ColumnType } from "./types";

const optionSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(80),
  color: z.string().min(1).max(32),
});

const emailSchema = z.string().email();
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value == null) return null;
  if (typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function isClearCellValue(type: ColumnType, value: unknown): boolean {
  if (value == null) return true;
  const record = asRecord(value);
  if (!record) return false;
  if (Object.keys(record).length === 0) return true;

  switch (type) {
    case "text":
    case "long_text":
    case "email":
    case "phone":
    case "date":
    case "hour":
    case "week":
    case "formula":
      return record.value == null || record.value === "";
    case "number":
    case "rating":
      return record.value == null || record.value === "";
    case "status":
    case "dropdown":
      return !record.optionId;
    case "person":
      return !record.userId;
    case "checkbox":
      return false;
    case "tags":
      return !Array.isArray(record.optionIds) || record.optionIds.length === 0;
    case "link":
      return !record.url;
    case "file":
      return !Array.isArray(record.files) || record.files.length === 0;
    case "timeline":
      return !record.start && !record.end;
    case "location":
      return !record.text && record.lat == null && record.lng == null;
    case "connect":
      return !record.boardId || !record.itemId;
    case "mirror":
      return record.value == null || record.value === "";
    case "doc":
      return !record.docId;
    default:
      return false;
  }
}

export function validateColumnConfig(
  type: ColumnType,
  config: unknown
): ValidationResult<Record<string, unknown>> {
  const record = asRecord(config) ?? {};
  const defaults = defaultConfigForType(type);
  const merged = { ...defaults, ...record };

  if (type === "status" || type === "dropdown" || type === "tags") {
    const parsed = z.array(optionSchema).min(1).safeParse(merged.options);
    if (!parsed.success) {
      return { ok: false, error: "At least one option with a label is required" };
    }
    return { ok: true, value: { ...merged, options: parsed.data } };
  }

  if (type === "rating") {
    const max = Number(merged.max ?? 5);
    if (!Number.isInteger(max) || max < 1 || max > 10) {
      return { ok: false, error: "Rating max must be an integer from 1 to 10" };
    }
    return { ok: true, value: { ...merged, max } };
  }

  if (type === "long_text") {
    const maxLength = Number(merged.maxLength ?? 4000);
    if (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > 20000) {
      return { ok: false, error: "Long text max length must be between 1 and 20000" };
    }
    return { ok: true, value: { ...merged, maxLength } };
  }

    if (type === "formula") {
    const expression = String(merged.expression ?? "");
    if (expression.length > 2000) {
      return { ok: false, error: "Formula must be 2000 characters or less" };
    }
    if (expression.trim()) {
      const parsed = parseFormula(expression);
      if (!parsed.ok) {
        return { ok: false, error: parsed.error };
      }
    }
    return { ok: true, value: { ...merged, expression } };
  }

  if (type === "mirror") {
    const connectColumnId = String(merged.connectColumnId ?? "");
    const remoteColumnId = String(merged.remoteColumnId ?? "");
    const remoteBoardId = String(merged.remoteBoardId ?? "");
    return { ok: true, value: { ...merged, connectColumnId, remoteColumnId, remoteBoardId } };
  }

  return { ok: true, value: merged };
}

export function validateCellValue(
  type: ColumnType,
  value: unknown,
  config: Record<string, unknown> = {}
): ValidationResult<Json> {
  if (isClearCellValue(type, value)) {
    return { ok: true, value: {} };
  }

  const record = asRecord(value);
  if (!record) {
    return { ok: false, error: "Invalid cell value" };
  }

  switch (type) {
    case "text":
    case "long_text": {
      const text = String(record.value ?? "");
      const maxLength =
        type === "long_text" ? Number(config.maxLength ?? 4000) : Number(config.maxLength ?? 2000);
      if (text.length > maxLength) {
        return { ok: false, error: `Text exceeds ${maxLength} characters` };
      }
      return { ok: true, value: { value: text } };
    }
    case "email": {
      const email = String(record.value ?? "").trim();
      const parsed = emailSchema.safeParse(email);
      if (!parsed.success) {
        return { ok: false, error: "Enter a valid email address" };
      }
      return { ok: true, value: { value: parsed.data } };
    }
    case "phone": {
      const phone = String(record.value ?? "").trim();
      if (!isValidPhone(phone)) {
        return { ok: false, error: "Enter a valid phone number" };
      }
      return { ok: true, value: { value: phone } };
    }
    case "number": {
      const numeric = Number(record.value);
      if (!Number.isFinite(numeric)) {
        return { ok: false, error: "Enter a valid number" };
      }
      return { ok: true, value: { value: numeric } };
    }
    case "rating": {
      const max = Number(config.max ?? 5);
      const rating = Number(record.value);
      if (!Number.isInteger(rating) || rating < 1 || rating > max) {
        return { ok: false, error: `Rating must be between 1 and ${max}` };
      }
      return { ok: true, value: { value: rating } };
    }
    case "status":
    case "dropdown": {
      const optionId = String(record.optionId ?? "");
      if (!optionId) {
        return { ok: true, value: {} };
      }
      return { ok: true, value: { optionId } };
    }
    case "date": {
      const date = String(record.value ?? "");
      const parsed = isoDateSchema.safeParse(date);
      if (!parsed.success) {
        return { ok: false, error: "Enter a valid date" };
      }
      return { ok: true, value: { value: parsed.data } };
    }
    case "timeline": {
      const start = record.start ? String(record.start) : "";
      const end = record.end ? String(record.end) : "";
      if (start) {
        const parsedStart = isoDateSchema.safeParse(start);
        if (!parsedStart.success) {
          return { ok: false, error: "Enter a valid start date" };
        }
      }
      if (end) {
        const parsedEnd = isoDateSchema.safeParse(end);
        if (!parsedEnd.success) {
          return { ok: false, error: "Enter a valid end date" };
        }
      }
      if (start && end && start > end) {
        return { ok: false, error: "Timeline start must be on or before end" };
      }
      return { ok: true, value: { start: start || undefined, end: end || undefined } };
    }
    case "person": {
      const userId = String(record.userId ?? "");
      const parsed = z.string().uuid().safeParse(userId);
      if (!parsed.success) {
        return { ok: false, error: "Select a valid person" };
      }
      return { ok: true, value: { userId: parsed.data } };
    }
    case "checkbox": {
      return { ok: true, value: { checked: Boolean(record.checked) } };
    }
    case "tags": {
      const optionIds = Array.isArray(record.optionIds)
        ? record.optionIds.filter((id): id is string => typeof id === "string" && id.length > 0)
        : [];
      return { ok: true, value: { optionIds } };
    }
    case "link": {
      const url = String(record.url ?? "").trim();
      if (!url || url.length > 2000) {
        return { ok: false, error: "Enter a URL" };
      }
      const text = record.text ? String(record.text) : undefined;
      return { ok: true, value: { url, text } };
    }
    case "file": {
      const files = Array.isArray(record.files) ? record.files : [];
      const parsed: { name: string; url: string }[] = [];
      for (const file of files) {
        const row = asRecord(file);
        if (!row) {
          return { ok: false, error: "Invalid file entry" };
        }
        const url = String(row.url ?? "").trim();
        const name = String(row.name ?? "").trim() || url;
        if (!name) {
          return { ok: false, error: "Each file needs a name" };
        }
        if (url && !isHttpUrl(url)) {
          return { ok: false, error: "Each file needs a valid http(s) URL" };
        }
        parsed.push({ name, url });
      }
      return { ok: true, value: { files: parsed } };
    }
    case "hour": {
      const hour = String(record.value ?? "").trim();
      if (!/^\d{1,2}:\d{2}$/.test(hour)) {
        return { ok: false, error: "Enter a time as HH:MM" };
      }
      const [h, m] = hour.split(":").map(Number);
      if (h > 23 || m > 59) {
        return { ok: false, error: "Enter a valid time" };
      }
      return { ok: true, value: { value: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` } };
    }
    case "week": {
      const week = String(record.value ?? "").trim();
      if (!/^\d{4}-W\d{2}$/.test(week)) {
        return { ok: false, error: "Enter a week as YYYY-Www" };
      }
      return { ok: true, value: { value: week } };
    }
    case "location": {
      const text = String(record.text ?? record.value ?? "").trim();
      if (!text) {
        return { ok: false, error: "Enter a location" };
      }
      const lat = record.lat == null || record.lat === "" ? undefined : Number(record.lat);
      const lng = record.lng == null || record.lng === "" ? undefined : Number(record.lng);
      if (lat != null && !Number.isFinite(lat)) {
        return { ok: false, error: "Latitude must be a number" };
      }
      if (lng != null && !Number.isFinite(lng)) {
        return { ok: false, error: "Longitude must be a number" };
      }
      return { ok: true, value: { text, lat, lng } };
    }
    case "formula": {
      return { ok: true, value: { value: String(record.value ?? "") } };
    }
    case "connect": {
      const boardId = String(record.boardId ?? "");
      const itemId = String(record.itemId ?? "");
      if (!z.string().uuid().safeParse(boardId).success || !z.string().uuid().safeParse(itemId).success) {
        return { ok: false, error: "Connect a board item" };
      }
      const name = record.name ? String(record.name) : undefined;
      return { ok: true, value: { boardId, itemId, name } };
    }
    case "mirror": {
      return { ok: true, value: { value: String(record.value ?? "") } };
    }
    case "doc": {
      const docId = String(record.docId ?? "");
      if (!z.string().uuid().safeParse(docId).success) {
        return { ok: false, error: "Select a Workdoc" };
      }
      const title = record.title ? String(record.title) : undefined;
      return { ok: true, value: { docId, title } };
    }
    default:
      return { ok: false, error: "Unsupported column type" };
  }
}

export function parseColumnType(value: unknown): ValidationResult<ColumnType> {
  if (!isColumnType(value)) {
    return { ok: false, error: "Unknown column type" };
  }
  if (
    PLATFORM_COLUMN_TYPES.includes(value) &&
    !COLUMN_PLATFORM_NEW_TYPES_ENABLED
  ) {
    return { ok: false, error: "This column type is not enabled" };
  }
  return { ok: true, value };
}
