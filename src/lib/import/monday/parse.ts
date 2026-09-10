import ExcelJS from "exceljs";
import JSZip from "jszip";
import { csvRecords } from "@/lib/csv/rfc4180";
import {
  buildMondayColumn,
  extractDependencyIds,
  kernelDatesFromColumn,
  mapMondayType,
  parseDurationMinutes,
  parseMondayCellValue,
  slugify,
} from "./map";
import type {
  MondayBoard,
  MondayCell,
  MondayColumn,
  MondayDump,
  MondayGroup,
  MondayItem,
  MondayPreview,
} from "./types";
import { MAX_MONDAY_DUMP_BYTES } from "./types";

const NAME_HEADERS = new Set(["name", "item", "item name", "task"]);
const GROUP_HEADERS = new Set(["group", "groups"]);
const PARENT_HEADERS = new Set(["parent", "parent item", "parent item name"]);
const SKIP_HEADERS = new Set(["subitems", "subitem"]);
const UPDATE_HEADERS = new Set(["updates", "update", "comments", "comment"]);

export function isNameHeader(header: string): boolean {
  return NAME_HEADERS.has(header.trim().toLowerCase());
}

export function isGroupHeader(header: string): boolean {
  return GROUP_HEADERS.has(header.trim().toLowerCase());
}

function isParentHeader(header: string): boolean {
  return PARENT_HEADERS.has(header.trim().toLowerCase());
}

function looksLikeMondayTypeLabel(cell: string): boolean {
  const trimmed = cell.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (isNameHeader(trimmed) || isGroupHeader(trimmed) || isParentHeader(trimmed)) return true;
  if (UPDATE_HEADERS.has(lower) || SKIP_HEADERS.has(lower)) return true;
  return mapMondayType(trimmed, trimmed) !== "text";
}

function isMondayTypeAnnotationRow(row: string[], nameIndex: number): boolean {
  const name = (nameIndex >= 0 ? row[nameIndex] : row[0] || "").trim();
  if (name && !isNameHeader(name) && !looksLikeMondayTypeLabel(name)) return false;
  const cells = row.map((cell) => cell.trim()).filter(Boolean);
  return cells.length >= 2 && cells.every(looksLikeMondayTypeLabel);
}

function sheetRows(worksheet: ExcelJS.Worksheet): string[][] {
  const rows: string[][] = [];
  worksheet.eachRow((row) => {
    const values = Array.isArray(row.values) ? row.values.slice(1) : [];
    rows.push(values.map((cell) => cellText(cell)));
  });
  return rows;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "object" && value && "text" in value) {
    return String((value as { text: unknown }).text ?? "");
  }
  if (typeof value === "object" && value && "richText" in value) {
    const rich = (value as { richText?: Array<{ text?: string }> }).richText ?? [];
    return rich.map((part) => part.text ?? "").join("");
  }
  if (typeof value === "object" && value && "result" in value) {
    return cellText((value as { result: unknown }).result);
  }
  if (typeof value === "object" && value && "hyperlink" in value) {
    const link = value as { text?: string; hyperlink?: string };
    return link.text || link.hyperlink || "";
  }
  return String(value);
}

function findHeaderRow(rows: string[][]): number {
  for (let index = 0; index < Math.min(rows.length, 8); index += 1) {
    const headers = rows[index].map((cell) => cell.trim().toLowerCase());
    if (headers.some((header) => isNameHeader(header))) {
      return index;
    }
  }
  return 0;
}

function columnIndex(headers: string[], predicate: (header: string) => boolean): number {
  return headers.findIndex((header) => predicate(header));
}

export function parseMondayTable(
  rows: string[][],
  boardName: string,
  options: { parentExternalId?: string; boardExternalId?: string } = {}
): MondayBoard {
  if (rows.length === 0) {
    return emptyBoard(boardName, options.boardExternalId);
  }

  const headerIndex = findHeaderRow(rows);
  const headers = rows[headerIndex].map((header) => header.trim());
  const nameIndex = columnIndex(headers, isNameHeader);
  const groupIndex = columnIndex(headers, isGroupHeader);
  const parentIndex = columnIndex(headers, isParentHeader);
  const updateIndex = columnIndex(headers, (header) => UPDATE_HEADERS.has(header.trim().toLowerCase()));
  let dataRows = rows.slice(headerIndex + 1);

  const columnDefs = headers
    .map((header, index) => ({ header, index }))
    .filter(
      ({ header, index }) =>
        header &&
        index !== nameIndex &&
        index !== groupIndex &&
        index !== parentIndex &&
        !SKIP_HEADERS.has(header.toLowerCase()) &&
        !UPDATE_HEADERS.has(header.toLowerCase())
    );

  if (dataRows[0] && isMondayTypeAnnotationRow(dataRows[0], nameIndex)) {
    dataRows = dataRows.slice(1);
  }

  const samplesByColumn = new Map<number, string[]>();
  for (const def of columnDefs) {
    samplesByColumn.set(
      def.index,
      dataRows.map((row) => row[def.index] || "").filter((value) => value.trim())
    );
  }

  const columns: MondayColumn[] = columnDefs.map((def) =>
    buildMondayColumn({
      externalId: slugify(def.header, `col-${def.index}`),
      name: def.header,
      mondayType: def.header,
      samples: samplesByColumn.get(def.index),
    })
  );

  const groups = new Map<string, MondayGroup>();
  const items: MondayItem[] = [];
  let currentGroup = "Default";

  dataRows.forEach((row, rowIndex) => {
    const name = nameIndex >= 0 ? (row[nameIndex] || "").trim() : (row[0] || "").trim();
    const groupName =
      groupIndex >= 0 ? (row[groupIndex] || "").trim() || currentGroup : currentGroup;

    if (!name) {
      if (groupName && groupName !== currentGroup) {
        currentGroup = groupName;
        const groupId = slugify(groupName, "group");
        if (!groups.has(groupId)) {
          groups.set(groupId, { externalId: groupId, name: groupName });
        }
      }
      return;
    }

    currentGroup = groupName;
    const groupId = slugify(groupName, "group");
    if (!groups.has(groupId)) {
      groups.set(groupId, { externalId: groupId, name: groupName });
    }

    const parentName =
      options.parentExternalId ||
      (parentIndex >= 0 ? slugify(row[parentIndex] || "", "") : undefined);

    const cells: Record<string, MondayCell> = {};
    const files: MondayItem["files"] = [];
    const dependencies: string[] = [];
    const timeEntries: MondayItem["timeEntries"] = [];
    let estimateMinutes: number | undefined;
    let assigneeRaw: string | undefined;
    let dueDate: string | undefined;
    let startDate: string | undefined;

    columns.forEach((column, columnOffset) => {
      const raw = (row[columnDefs[columnOffset].index] || "").trim();
      if (!raw) return;

      if (column.orbitType === "dependency") {
        dependencies.push(...extractDependencyIds(raw).map((id) => slugify(id, id)));
        return;
      }

      if (column.orbitType === "time_tracking") {
        const minutes = parseDurationMinutes(raw);
        if (minutes) {
          if (/estimate/i.test(column.name)) {
            estimateMinutes = minutes;
          } else {
            timeEntries.push({ minutes, description: "Imported from Monday" });
          }
        }
        return;
      }

      const value = parseMondayCellValue(column, raw);
      cells[column.externalId] = {
        columnExternalId: column.externalId,
        raw,
        value,
      };

      if (column.orbitType === "file") {
        const listed = (value as { files?: Array<{ name: string; url: string }> }).files || [];
        files.push(...listed);
      }
      if (column.orbitType === "person") {
        assigneeRaw = raw;
      }
      const dates = kernelDatesFromColumn(column, raw, value);
      if (dates.startDate) startDate = dates.startDate;
      if (dates.dueDate) dueDate = dates.dueDate;
    });

    const externalId = [
      slugify(boardName, "board"),
      groupId,
      parentName || "",
      slugify(name, "item"),
      String(rowIndex + 1),
    ]
      .filter(Boolean)
      .join(":");

    items.push({
      externalId,
      name,
      groupExternalId: groupId,
      parentExternalId: parentName || undefined,
      cells,
      updates:
        updateIndex >= 0 && (row[updateIndex] || "").trim()
          ? [
              {
                externalId: `${externalId}:update`,
                body: row[updateIndex].trim(),
              },
            ]
          : [],
      files,
      dependencies,
      timeEntries,
      estimateMinutes,
      assigneeRaw,
      dueDate,
      startDate,
    });
  });

  if (groups.size === 0) {
    groups.set("default", { externalId: "default", name: "Default" });
  }

  return {
    externalId: options.boardExternalId || slugify(boardName, "board"),
    name: boardName,
    groups: [...groups.values()],
    columns: columns.filter((column) => column.orbitType !== "dependency" && column.orbitType !== "time_tracking"),
    items,
  };
}

function emptyBoard(name: string, externalId?: string): MondayBoard {
  return {
    externalId: externalId || slugify(name, "board"),
    name,
    groups: [{ externalId: "default", name: "Default" }],
    columns: [],
    items: [],
  };
}

export function parseMondayCsv(text: string, boardName = "Imported board"): MondayBoard {
  const { headers, rows } = csvRecords(text);
  return parseMondayTable([headers, ...rows], boardName);
}

export async function parseMondayXlsx(buffer: ArrayBuffer, fallbackName = "Imported board"): Promise<MondayDump> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const boards: MondayBoard[] = [];
  const subitemSheets: Array<{ parentBoard: string; board: MondayBoard }> = [];

  workbook.eachSheet((sheet) => {
    const rows = sheetRows(sheet);
    if (rows.length === 0) return;
    const title = sheet.name || fallbackName;
    const parsed = parseMondayTable(rows, /subitem/i.test(title) ? fallbackName : title, {
      boardExternalId: slugify(title, "board"),
    });

    if (/subitem/i.test(title)) {
      subitemSheets.push({ parentBoard: slugify(fallbackName, "board"), board: parsed });
      return;
    }

    boards.push(parsed);
  });

  if (boards.length === 0 && subitemSheets.length > 0) {
    boards.push(emptyBoard(fallbackName));
  }

  for (const extra of subitemSheets) {
    const parent = boards.find((board) => board.externalId === extra.parentBoard) || boards[0];
    if (!parent) continue;
    mergeSubitems(parent, extra.board);
  }

  return { boards: boards.length > 0 ? boards : [emptyBoard(fallbackName)] };
}

function mergeSubitems(parent: MondayBoard, sheet: MondayBoard) {
  const existingKeys = new Set(parent.columns.map((column) => column.externalId));
  for (const column of sheet.columns) {
    if (!existingKeys.has(column.externalId)) {
      parent.columns.push(column);
      existingKeys.add(column.externalId);
    }
  }

  const byName = new Map(parent.items.map((item) => [item.name.trim().toLowerCase(), item]));
  for (const item of sheet.items) {
    const parentItem = item.parentExternalId
      ? parent.items.find((row) => slugify(row.name) === item.parentExternalId) ||
        byName.get(item.parentExternalId.replace(/-/g, " "))
      : undefined;
    parent.items.push({
      ...item,
      parentExternalId: parentItem?.externalId || item.parentExternalId,
      groupExternalId: parentItem?.groupExternalId || item.groupExternalId,
    });
  }
}

export async function parseMondayZip(buffer: ArrayBuffer): Promise<MondayDump> {
  const zip = await JSZip.loadAsync(buffer);
  const boards: MondayBoard[] = [];

  for (const [name, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    const lower = name.toLowerCase();
    if (lower.endsWith(".csv")) {
      const text = await entry.async("text");
      boards.push(parseMondayCsv(text, fileTitle(name)));
    } else if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      const bytes = await entry.async("arraybuffer");
      const dump = await parseMondayXlsx(bytes, fileTitle(name));
      boards.push(...dump.boards);
    }
  }

  return { boards: boards.length > 0 ? boards : [emptyBoard("Imported board")] };
}

function fileTitle(path: string): string {
  const base = path.split("/").pop() || path;
  return base.replace(/\.(csv|xlsx|xls)$/i, "") || "Imported board";
}

export async function parseMondayDumpFromFile(input: {
  name: string;
  bytes: ArrayBuffer;
}): Promise<MondayDump> {
  if (input.bytes.byteLength > MAX_MONDAY_DUMP_BYTES) {
    throw new Error("File is larger than 8 MB");
  }

  const lower = input.name.toLowerCase();
  if (lower.endsWith(".zip")) {
    return parseMondayZip(input.bytes);
  }
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    return parseMondayXlsx(input.bytes, fileTitle(input.name));
  }
  const text = new TextDecoder().decode(input.bytes);
  return { boards: [parseMondayCsv(text, fileTitle(input.name))] };
}

export function buildMondayPreview(dump: MondayDump): MondayPreview {
  const receivers = dump.boards.flatMap((board) =>
    board.columns.map((column) => ({
      boardExternalId: board.externalId,
      boardName: board.name,
      columnName: column.name,
      mondayType: column.mondayType,
      receiver: column.receiver.label,
      orbitType: column.orbitType,
      blocked: false,
    }))
  );

  const extra = dump.boards.flatMap((board) => {
    const rows = [];
    if (board.items.some((item) => item.updates.length > 0)) {
      rows.push({
        boardExternalId: board.externalId,
        boardName: board.name,
        columnName: "Updates",
        mondayType: "updates",
        receiver: "Comments tab",
        orbitType: "text" as const,
        blocked: false,
      });
    }
    if (board.items.some((item) => item.files.length > 0)) {
      rows.push({
        boardExternalId: board.externalId,
        boardName: board.name,
        columnName: "Files",
        mondayType: "file",
        receiver: "Files tab + file cell",
        orbitType: "file" as const,
        blocked: false,
      });
    }
    if (board.items.some((item) => item.dependencies.length > 0)) {
      rows.push({
        boardExternalId: board.externalId,
        boardName: board.name,
        columnName: "Dependencies",
        mondayType: "dependency",
        receiver: "Dependencies picker",
        orbitType: "dependency" as const,
        blocked: false,
      });
    }
    if (board.items.some((item) => item.timeEntries.length > 0 || item.estimateMinutes)) {
      rows.push({
        boardExternalId: board.externalId,
        boardName: board.name,
        columnName: "Time tracking",
        mondayType: "time_tracking",
        receiver: "Time tracker + estimate",
        orbitType: "time_tracking" as const,
        blocked: false,
      });
    }
    return rows;
  });

  return {
    dump,
    receivers: [...receivers, ...extra],
    stats: {
      boards: dump.boards.length,
      items: dump.boards.reduce((sum, board) => sum + board.items.length, 0),
      comments: dump.boards.reduce(
        (sum, board) => sum + board.items.reduce((inner, item) => inner + item.updates.length, 0),
        0
      ),
      files: dump.boards.reduce(
        (sum, board) => sum + board.items.reduce((inner, item) => inner + item.files.length, 0),
        0
      ),
      dependencies: dump.boards.reduce(
        (sum, board) => sum + board.items.reduce((inner, item) => inner + item.dependencies.length, 0),
        0
      ),
      timeEntries: dump.boards.reduce(
        (sum, board) => sum + board.items.reduce((inner, item) => inner + item.timeEntries.length, 0),
        0
      ),
    },
  };
}
