import type { ColumnType } from "@/lib/columns";
import type { Json } from "@/types/database.types";

export const MONDAY_SOURCE = "monday" as const;

export type MondayReceiverKind =
  | "cell"
  | "item_kernel"
  | "comments"
  | "files"
  | "dependencies"
  | "time"
  | "groups"
  | "board";

export type MondayColumnKind = ColumnType | "dependency" | "time_tracking";

export interface MondayReceiver {
  kind: MondayReceiverKind;
  label: string;
  orbitType?: MondayColumnKind;
}

export interface MondayColumn {
  externalId: string;
  name: string;
  mondayType: string;
  orbitType: MondayColumnKind;
  receiver: MondayReceiver;
  config: Record<string, unknown>;
}

export interface MondayGroup {
  externalId: string;
  name: string;
  color?: string | null;
}

export interface MondayUpdate {
  externalId: string;
  body: string;
  authorName?: string;
  createdAt?: string;
}

export interface MondayFile {
  name: string;
  url?: string;
  assetId?: string;
}

export interface MondayTimeEntry {
  minutes: number;
  description?: string;
  startedAt?: string;
  endedAt?: string;
}

export interface MondayCell {
  columnExternalId: string;
  raw: string;
  value: Json;
}

export interface MondayItem {
  externalId: string;
  name: string;
  groupExternalId: string;
  parentExternalId?: string;
  cells: Record<string, MondayCell>;
  updates: MondayUpdate[];
  files: MondayFile[];
  /** External ids of items that block this item. */
  dependencies: string[];
  timeEntries: MondayTimeEntry[];
  estimateMinutes?: number;
  assigneeRaw?: string;
  dueDate?: string;
  startDate?: string;
}

export interface MondayBoard {
  externalId: string;
  name: string;
  groups: MondayGroup[];
  columns: MondayColumn[];
  items: MondayItem[];
}

export interface MondayDump {
  boards: MondayBoard[];
}

export interface MondayPreviewColumn {
  boardExternalId: string;
  boardName: string;
  columnName: string;
  mondayType: string;
  receiver: string;
  orbitType: MondayColumnKind;
  blocked: boolean;
}

export interface MondayPreview {
  dump: MondayDump;
  receivers: MondayPreviewColumn[];
  stats: {
    boards: number;
    items: number;
    comments: number;
    files: number;
    dependencies: number;
    timeEntries: number;
  };
}

export const MAX_MONDAY_DUMP_BYTES = 8 * 1024 * 1024;
