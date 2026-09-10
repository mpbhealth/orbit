import type { BoardVisibility } from "@/types/database.types";

export const BOARD_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#64748b",
] as const;

export const BOARD_ICONS = [
  "layout-grid",
  "rocket",
  "target",
  "briefcase",
  "star",
  "folder",
] as const;

export type BoardIconName = (typeof BOARD_ICONS)[number];

export const BOARD_VISIBILITY_OPTIONS: Array<{
  value: BoardVisibility;
  label: string;
  description: string;
}> = [
  {
    value: "workspace",
    label: "Workspace",
    description: "Everyone in this workspace can open it",
  },
  {
    value: "private",
    label: "Private",
    description: "Only you, admins, and invited members",
  },
  {
    value: "shareable",
    label: "Shareable",
    description: "Workspace members can open it, and you can copy an invite link",
  },
];

export function isBoardVisibility(value: unknown): value is BoardVisibility {
  return value === "workspace" || value === "private" || value === "shareable";
}

export function isBoardColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value);
}

export function isBoardIcon(value: unknown): value is BoardIconName {
  return typeof value === "string" && (BOARD_ICONS as readonly string[]).includes(value);
}

export function visibilityLabel(visibility: BoardVisibility | null | undefined): string {
  if (visibility === "private") return "Private";
  if (visibility === "shareable") return "Shareable";
  return "Workspace";
}
