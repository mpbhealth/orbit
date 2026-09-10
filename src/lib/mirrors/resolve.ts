import { comparableCellValue } from "@/lib/columns/values";
import type { ColumnType } from "@/lib/columns/types";
import type { BoardColumn } from "@/types/database.types";

export function connectTarget(value: unknown): { boardId: string; itemId: string } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as { boardId?: unknown; itemId?: unknown };
  if (typeof record.boardId !== "string" || typeof record.itemId !== "string") return null;
  if (!record.boardId || !record.itemId) return null;
  return { boardId: record.boardId, itemId: record.itemId };
}

export function mirrorConfig(
  config: unknown
): { connectColumnId: string; remoteColumnId: string } | null {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  const record = config as { connectColumnId?: unknown; remoteColumnId?: unknown };
  if (typeof record.connectColumnId !== "string" || typeof record.remoteColumnId !== "string") {
    return null;
  }
  return { connectColumnId: record.connectColumnId, remoteColumnId: record.remoteColumnId };
}

export function mirrorDisplay(type: ColumnType, value: unknown): string {
  if (type === "status" || type === "dropdown") {
    const record = value && typeof value === "object" && !Array.isArray(value)
      ? (value as { optionId?: string; label?: string })
      : null;
    return record?.label || record?.optionId || "";
  }
  const comparable = comparableCellValue(type, value);
  if (comparable == null) return "";
  return String(comparable);
}

export function resolveMirrorValue(
  itemCells: Record<string, { value?: unknown } | undefined>,
  mirrorColumn: BoardColumn,
  connectedCells: Record<string, { value?: unknown } | undefined>,
  remoteColumns: BoardColumn[]
): string {
  const config = mirrorConfig(mirrorColumn.config);
  if (!config) return "";
  const target = connectTarget(itemCells[config.connectColumnId]?.value);
  if (!target) return "";
  const remote = remoteColumns.find((column) => column.id === config.remoteColumnId);
  if (!remote) return "";
  return mirrorDisplay(remote.type, connectedCells[remote.id]?.value);
}
