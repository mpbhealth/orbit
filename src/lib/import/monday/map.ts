import { defaultConfigForType, isColumnType, type ColumnOption, type ColumnType } from "@/lib/columns";
import { csvTextToCellJson, parseFlexibleDate } from "@/lib/csv/cells";
import type { Json } from "@/types/database.types";
import type { Profile } from "@/types/database.types";
import type { MondayColumn, MondayColumnKind, MondayReceiver } from "./types";
import { matchPerson } from "./people";

const TYPE_ALIASES: Record<string, string> = {
  status: "status",
  color: "status",
  dropdown: "dropdown",
  people: "person",
  person: "person",
  multiple_person: "person",
  date: "date",
  timeline: "timeline",
  numbers: "number",
  number: "number",
  numeric: "number",
  checkbox: "checkbox",
  boolean: "checkbox",
  text: "text",
  long_text: "long_text",
  "long-text": "long_text",
  longtext: "long_text",
  email: "email",
  phone: "phone",
  link: "link",
  url: "link",
  tags: "tags",
  tag: "tags",
  rating: "rating",
  file: "file",
  files: "file",
  hour: "hour",
  hour_picker: "hour",
  week: "week",
  location: "location",
  country: "location",
  world_clock: "location",
  formula: "formula",
  auto_number: "formula",
  item_id: "formula",
  creation_log: "formula",
  last_updated: "formula",
  dependency: "dependency",
  board_relation: "dependency",
  connect_boards: "dependency",
  time_tracking: "time_tracking",
  duration: "time_tracking",
};

const RECEIVER_LABELS: Record<MondayColumnKind, MondayReceiver> = {
  text: { kind: "cell", label: "Text cell (table + drawer)", orbitType: "text" },
  number: { kind: "cell", label: "Number cell (table + drawer)", orbitType: "number" },
  status: { kind: "cell", label: "Status cell (table + drawer + My Work)", orbitType: "status" },
  date: { kind: "item_kernel", label: "Date cell + item due/start + calendars", orbitType: "date" },
  person: { kind: "item_kernel", label: "Person cell + item assignee + My Work", orbitType: "person" },
  checkbox: { kind: "cell", label: "Checkbox cell (table + drawer)", orbitType: "checkbox" },
  tags: { kind: "cell", label: "Tags cell (table + drawer)", orbitType: "tags" },
  link: { kind: "cell", label: "Link cell (table + drawer)", orbitType: "link" },
  long_text: { kind: "cell", label: "Long text cell (table + drawer)", orbitType: "long_text" },
  dropdown: { kind: "cell", label: "Dropdown cell (table + drawer)", orbitType: "dropdown" },
  email: { kind: "cell", label: "Email cell (table + drawer)", orbitType: "email" },
  phone: { kind: "cell", label: "Phone cell (table + drawer)", orbitType: "phone" },
  file: { kind: "files", label: "File cell + Files tab", orbitType: "file" },
  rating: { kind: "cell", label: "Rating cell (table + drawer)", orbitType: "rating" },
  timeline: { kind: "item_kernel", label: "Timeline cell + item dates + calendars", orbitType: "timeline" },
  hour: { kind: "cell", label: "Hour cell (table + drawer)", orbitType: "hour" },
  week: { kind: "cell", label: "Week cell (table + drawer)", orbitType: "week" },
  location: { kind: "cell", label: "Location cell (table + drawer)", orbitType: "location" },
  formula: { kind: "cell", label: "Formula cell (set an expression to compute live)", orbitType: "formula" },
  connect: { kind: "cell", label: "Connect cell (linked item on another board)", orbitType: "connect" },
  mirror: { kind: "cell", label: "Mirror cell (live value from a connected item)", orbitType: "mirror" },
  doc: { kind: "cell", label: "Workdoc cell", orbitType: "doc" },
  dependency: { kind: "dependencies", label: "Dependencies picker", orbitType: "dependency" },
  time_tracking: { kind: "time", label: "Time tracker + estimate", orbitType: "time_tracking" },
};

export function mondayLabelText(value: unknown): string | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed || null;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value && typeof value === "object") {
    const row = value as Record<string, unknown>;
    for (const key of ["name", "label", "text", "title"]) {
      if (typeof row[key] === "string" && row[key].trim()) {
        return row[key].trim();
      }
    }
  }
  return null;
}

export function mondayLabelTexts(samples: unknown[] | undefined): string[] {
  if (!samples) return [];
  return samples.map(mondayLabelText).filter((value): value is string => Boolean(value));
}

export function slugify(value: unknown, fallback = "col"): string {
  const slug = String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

export function normalizeMondayType(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
    .replace(/[()]/g, "");
}

export function mapMondayType(rawType: string, header = "", samples: unknown[] = []): MondayColumnKind {
  const fromType = TYPE_ALIASES[normalizeMondayType(rawType)];
  if (fromType) return fromType as MondayColumnKind;

  const headerType = header.match(/\(([^)]+)\)/)?.[1];
  if (headerType) {
    const nested = TYPE_ALIASES[normalizeMondayType(headerType)];
    if (nested) return nested as MondayColumnKind;
  }

  const name = header.replace(/\(.*?\)/g, "").trim().toLowerCase();
  const nameAlias = TYPE_ALIASES[normalizeMondayType(name)];
  if (nameAlias) return nameAlias as MondayColumnKind;

  if (/status/.test(name)) return "status";
  if (/owner|assignee|person|people/.test(name)) return "person";
  if (/due|deadline/.test(name)) return "date";
  if (/start/.test(name)) return "date";
  if (/timeline/.test(name)) return "timeline";
  if (/email/.test(name)) return "email";
  if (/phone|mobile/.test(name)) return "phone";
  if (/file|attachment/.test(name)) return "file";
  if (/depend|blocking/.test(name)) return "dependency";
  if (/time tracking|estimate|logged/.test(name)) return "time_tracking";
  if (/location|country|address/.test(name)) return "location";
  if (/formula|auto number/.test(name)) return "formula";

  const useful = mondayLabelTexts(samples).slice(0, 12);
  if (useful.length > 0 && useful.every((sample) => Boolean(parseFlexibleDate(sample)))) {
    return "date";
  }
  if (useful.length > 0 && useful.every((sample) => /@/.test(sample) && sample.includes("."))) {
    return "email";
  }
  if (
    useful.length > 0 &&
    useful.every((sample) => ["true", "false", "yes", "no", "v", "x", "1", "0"].includes(sample.toLowerCase()))
  ) {
    return "checkbox";
  }
  if (useful.length > 0 && useful.every((sample) => /^https?:\/\//i.test(sample))) {
    return "link";
  }
  if (
    useful.length > 0 &&
    useful.every((sample) => Number.isFinite(Number(sample.replace(/[,$%]/g, ""))))
  ) {
    return "number";
  }

  return "text";
}

export function receiverFor(kind: MondayColumnKind): MondayReceiver {
  return RECEIVER_LABELS[kind] ?? RECEIVER_LABELS.text;
}

export function buildMondayColumn(input: {
  externalId: string;
  name: string;
  mondayType?: string;
  samples?: unknown[];
}): MondayColumn {
  const orbitType = mapMondayType(input.mondayType || input.name, input.name, input.samples ?? []);
  const config =
    orbitType !== "dependency" && orbitType !== "time_tracking" && isColumnType(orbitType)
      ? defaultConfigForType(orbitType)
      : {};

  if ((orbitType === "status" || orbitType === "dropdown" || orbitType === "tags") && input.samples) {
    const options = uniqueOptions(input.samples);
    if (options.length > 0) {
      config.options = options;
    }
  }

  return {
    externalId: input.externalId,
    name: input.name.replace(/\(.*?\)/g, "").trim() || input.name,
    mondayType: input.mondayType || orbitType,
    orbitType,
    receiver: receiverFor(orbitType),
    config,
  };
}

export function uniqueOptions(samples: unknown[]): ColumnOption[] {
  const seen = new Set<string>();
  const options: ColumnOption[] = [];
  const palette = ["#6b7280", "#3b82f6", "#8b5cf6", "#f59e0b", "#10b981", "#ef4444", "#ec4899"];

  for (const sample of mondayLabelTexts(samples)) {
    for (const part of sample.split(/[,;]/).map((value) => value.trim()).filter(Boolean)) {
      const key = part.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const id = slugify(part, `option_${options.length + 1}`);
      if (!id) continue;
      options.push({
        id,
        label: part,
        color: palette[options.length % palette.length],
      });
    }
  }

  return options.length > 0 ? options : (defaultConfigForType("status").options as ColumnOption[]);
}

export function parseDurationMinutes(raw: unknown): number | null {
  const text = String(raw ?? "").trim().toLowerCase();
  if (!text) return null;
  if (/^\d+$/.test(text)) return Number(text);
  const hours = text.match(/(\d+(?:\.\d+)?)\s*h/);
  const minutes = text.match(/(\d+(?:\.\d+)?)\s*m/);
  const colon = text.match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  if (colon) {
    return Number(colon[1]) * 60 + Number(colon[2]);
  }
  if (hours || minutes) {
    return Math.round((hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0));
  }
  const asNumber = Number(text.replace(/[^\d.]/g, ""));
  return Number.isFinite(asNumber) && asNumber > 0 ? Math.round(asNumber) : null;
}

export function parseMondayCellValue(
  column: MondayColumn,
  raw: unknown,
  members: Profile[] = []
): Json {
  const text = String(raw ?? "").trim();
  if (!text) return {};

  if (column.orbitType === "dependency" || column.orbitType === "time_tracking") {
    return { value: text };
  }

  if (column.orbitType === "person") {
    const matched = matchPerson(text, members);
    return matched ? { userId: matched.id } : { value: text };
  }

  if (column.orbitType === "file") {
    const files = text
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const pipe = part.indexOf("|");
        if (pipe >= 0) {
          return {
            name: part.slice(0, pipe).trim() || part.slice(pipe + 1).trim(),
            url: part.slice(pipe + 1).trim(),
          };
        }
        if (/^https?:\/\//i.test(part)) {
          return { name: decodeURIComponent(part.split("/").pop() || part), url: part };
        }
        return { name: part, url: "" };
      });
    return { files };
  }

  if (column.orbitType === "location") {
    return { text };
  }

  if (column.orbitType === "formula" || column.orbitType === "hour" || column.orbitType === "week") {
    const parsed = csvTextToCellJson(column.orbitType, text, column.config, members);
    return parsed.ok ? parsed.value : { value: text };
  }

  if (isColumnType(column.orbitType)) {
    const parsed = csvTextToCellJson(column.orbitType as ColumnType, text, column.config, members);
    if (parsed.ok) return parsed.value;
    if (column.orbitType === "status" || column.orbitType === "dropdown") {
      const options = uniqueOptions([
        ...((column.config.options as ColumnOption[] | undefined)?.map((option) => option.label) ?? []),
        text,
      ]);
      column.config.options = options;
      const retry = csvTextToCellJson(column.orbitType, text, column.config, members);
      if (retry.ok) return retry.value;
    }
    return { value: text };
  }

  return { value: text };
}

export function asIsoDate(value: unknown): string | undefined {
  if (value == null) return undefined;
  return parseFlexibleDate(String(value)) ?? undefined;
}

export function kernelDatesFromColumn(
  column: MondayColumn,
  raw: unknown,
  value: Json
): { dueDate?: string; startDate?: string } {
  if (column.orbitType === "date") {
    const parsed = asIsoDate(raw) || asIsoDate((value as { value?: unknown }).value);
    if (!parsed) return {};
    return /start/i.test(column.name) ? { startDate: parsed } : { dueDate: parsed };
  }
  if (column.orbitType === "timeline") {
    const range = value as { start?: unknown; end?: unknown };
    return {
      startDate: asIsoDate(range.start),
      dueDate: asIsoDate(range.end),
    };
  }
  return {};
}

export function extractDependencyIds(raw: unknown): string[] {
  return String(raw ?? "")
    .split(/[,;]/)
    .map((part) => part.trim())
    .filter(Boolean);
}
