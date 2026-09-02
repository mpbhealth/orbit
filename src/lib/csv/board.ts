import { isColumnType } from "@/lib/columns";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, BoardGroup, Profile } from "@/types/database.types";
import { csvTextToCellJson, displayCellText } from "./cells";
import { csvRecords, serializeCsv } from "./rfc4180";

export const CSV_NAME_HEADER = "Name";
export const CSV_GROUP_HEADER = "Group";
export const MAX_IMPORT_ROWS = 500;
export const MAX_CSV_BYTES = 512 * 1024;

export type CsvMappingKind = "name" | "group" | "column" | "skip";

export interface CsvColumnMapping {
  header: string;
  kind: CsvMappingKind;
  columnId?: string;
}

export interface CsvExportInput {
  items: ItemWithCells[];
  columns: BoardColumn[];
  groups: BoardGroup[];
  members?: Profile[];
}

export function buildCsvHeaders(columns: BoardColumn[]): string[] {
  const used = new Set<string>([CSV_NAME_HEADER.toLowerCase(), CSV_GROUP_HEADER.toLowerCase()]);
  const headers = [CSV_NAME_HEADER, CSV_GROUP_HEADER];

  for (const column of columns) {
    let name = column.name.trim() || column.key;
    const key = name.toLowerCase();
    if (used.has(key)) {
      name = `${name} (${column.key})`;
    }
    used.add(name.toLowerCase());
    headers.push(name);
  }

  return headers;
}

export function exportBoardCsv({ items, columns, groups, members = [] }: CsvExportInput): string {
  const headers = buildCsvHeaders(columns);
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  const rows = items.map((item) => {
    const cells = [
      item.name,
      groupNames.get(item.group_id) || "",
      ...columns.map((column) => {
        const type = isColumnType(column.type) ? column.type : "text";
        return displayCellText(type, item.cells[column.id]?.value, column.config, members);
      }),
    ];
    return cells;
  });
  return serializeCsv([headers, ...rows]);
}

export function suggestMappings(headers: string[], columns: BoardColumn[]): CsvColumnMapping[] {
  const available = [...columns];
  return headers.map((header) => {
    const normalized = header.trim().toLowerCase();
    if (!normalized) return { header, kind: "skip" };
    if (normalized === "name" || normalized === "item" || normalized === "item name") {
      return { header, kind: "name" };
    }
    if (normalized === "group" || normalized === "group name") {
      return { header, kind: "group" };
    }
    const nameMatch = available.findIndex((column) => column.name.trim().toLowerCase() === normalized);
    if (nameMatch >= 0) {
      const [column] = available.splice(nameMatch, 1);
      return { header, kind: "column", columnId: column.id };
    }
    const keyMatch = available.findIndex((column) => column.key.toLowerCase() === normalized);
    if (keyMatch >= 0) {
      const [column] = available.splice(keyMatch, 1);
      return { header, kind: "column", columnId: column.id };
    }
    return { header, kind: "skip" };
  });
}

export interface PreparedImportRow {
  name: string;
  groupId: string;
  cells: Array<{ columnId: string; value: import("@/types/database.types").Json }>;
}

export interface ImportPreparation {
  rows: PreparedImportRow[];
  errors: Array<{ row: number; message: string }>;
}

export function prepareImportRows(input: {
  csvText: string;
  mappings: CsvColumnMapping[];
  columns: BoardColumn[];
  groups: BoardGroup[];
  members: Profile[];
  fallbackGroupId: string;
}): ImportPreparation {
  const { headers, rows } = csvRecords(input.csvText);
  if (headers.length === 0) {
    return { rows: [], errors: [{ row: 1, message: "CSV is empty" }] };
  }

  if (!input.mappings.some((mapping) => mapping.kind === "name")) {
    return { rows: [], errors: [{ row: 1, message: "Map one column to Name" }] };
  }

  const fallback = input.groups.find((group) => group.id === input.fallbackGroupId);
  if (!fallback) {
    return { rows: [], errors: [{ row: 1, message: "Select a destination group" }] };
  }

  const headerIndex = new Map(headers.map((header, index) => [header, index]));
  const errors: Array<{ row: number; message: string }> = [];
  const prepared: PreparedImportRow[] = [];

  rows.slice(0, MAX_IMPORT_ROWS).forEach((row, index) => {
    const excelRow = index + 2;
    let name = "";
    let groupId = fallback.id;
    const cells: PreparedImportRow["cells"] = [];

    for (const mapping of input.mappings) {
      const cellIndex = headerIndex.get(mapping.header);
      const raw = cellIndex == null ? "" : (row[cellIndex] || "").trim();

      if (mapping.kind === "name") {
        name = raw;
        continue;
      }

      if (mapping.kind === "group") {
        if (!raw) continue;
        const match = input.groups.find(
          (group) => group.name.trim().toLowerCase() === raw.toLowerCase()
        );
        if (!match) {
          errors.push({ row: excelRow, message: `Unknown group “${raw}”; using ${fallback.name}` });
          continue;
        }
        groupId = match.id;
        continue;
      }

      if (mapping.kind !== "column" || !mapping.columnId || !raw) continue;

      const column = input.columns.find((entry) => entry.id === mapping.columnId);
      if (!column || !isColumnType(column.type)) {
        errors.push({ row: excelRow, message: `Unknown column for ${mapping.header}` });
        continue;
      }

      const config =
        column.config && typeof column.config === "object" && !Array.isArray(column.config)
          ? (column.config as Record<string, unknown>)
          : {};
      const parsed = csvTextToCellJson(column.type, raw, config, input.members);
      if (!parsed.ok) {
        errors.push({ row: excelRow, message: `${column.name}: ${parsed.error}` });
        continue;
      }
      if (Object.keys(parsed.value as object).length === 0) continue;
      cells.push({ columnId: column.id, value: parsed.value });
    }

    if (!name) {
      errors.push({ row: excelRow, message: "Name is required" });
      return;
    }

    if (name.length > 500) {
      errors.push({ row: excelRow, message: "Name is too long" });
      return;
    }

    prepared.push({ name, groupId, cells });
  });

  if (rows.length > MAX_IMPORT_ROWS) {
    errors.push({
      row: MAX_IMPORT_ROWS + 2,
      message: `Only the first ${MAX_IMPORT_ROWS} data rows are imported`,
    });
  }

  return { rows: prepared, errors };
}

export function filenameForBoard(boardName: string): string {
  const slug = boardName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const day = new Date().toISOString().slice(0, 10);
  return `${slug || "board"}-${day}.csv`;
}
