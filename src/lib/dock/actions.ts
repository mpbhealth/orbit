import type { DockActionConfig, DockLayout } from "@/types/database.types";
import { isDockIcon, type DockIconName } from "./icons";

export const DOCK_PREFS_UPDATED_EVENT = "orbit-dock-prefs-updated";

export type DockActionDef = {
  id: string;
  icon: DockIconName;
  label: string;
  shortcut?: string;
  glow?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  mobileNav?: boolean;
};

export const DOCK_ACTION_DEFS: DockActionDef[] = [
  { id: "station", icon: "home", label: "Station", shortcut: "G S", glow: "cyan", mobileNav: true },
  { id: "quick-add", icon: "plus", label: "Quick Add", shortcut: "N", glow: "emerald", mobileNav: true },
  { id: "universal-inbox", icon: "inbox", label: "Inbox", shortcut: "U", glow: "amber", mobileNav: true },
  { id: "queues", icon: "inbox", label: "Queues", shortcut: "Q", glow: "amber" },
  { id: "quicklinks", icon: "rocket", label: "Quicklinks", shortcut: "G Q", glow: "violet" },
  { id: "message", icon: "message-square", label: "Messages", shortcut: "M", glow: "cyan" },
  { id: "inbox", icon: "at-sign", label: "Mentions", shortcut: "I", glow: "amber" },
  { id: "my-work", icon: "briefcase", label: "My Work", shortcut: "G W", glow: "cyan", mobileNav: true },
  { id: "boards", icon: "layout-grid", label: "Boards", glow: "violet", mobileNav: true },
  { id: "automations", icon: "zap", label: "Automations", shortcut: "A", glow: "violet" },
  { id: "ai-copilot", icon: "sparkles", label: "AI Copilot", shortcut: "⌥⌘K", glow: "violet" },
  { id: "search", icon: "search", label: "Search", shortcut: "⌘K", glow: "cyan" },
  { id: "focus", icon: "focus", label: "Focus Mode", shortcut: "F", glow: "cyan" },
  { id: "learn", icon: "book-open", label: "Learn", shortcut: "G H", glow: "cyan" },
];

export const DEFAULT_DOCK_LAYOUT: DockLayout = {
  actions: DOCK_ACTION_DEFS.map((def, position) => ({
    id: def.id,
    enabled: true,
    position,
    icon: def.icon,
    hotkey: def.shortcut,
  })),
  collapsed: false,
  sidebarCollapsed: false,
};

export function overlayDockIcons<T extends { id: string; icon: DockIconName }>(
  actions: T[],
  layout: DockLayout | null | undefined
): T[] {
  const chosen = new Map<string, DockIconName>();
  for (const action of layout?.actions ?? []) {
    if (isDockIcon(action.icon)) chosen.set(action.id, action.icon);
  }
  return actions.map((action) => ({
    ...action,
    icon: chosen.get(action.id) ?? action.icon,
  }));
}

export function withDockActionIcon(
  layout: DockLayout,
  actionId: string,
  icon: DockIconName
): DockLayout {
  const byId = new Map(layout.actions.map((action) => [action.id, action]));
  const actions: DockActionConfig[] = DOCK_ACTION_DEFS.map((def, position) => {
    const existing = byId.get(def.id);
    return {
      id: def.id,
      enabled: existing?.enabled ?? true,
      position: existing?.position ?? position,
      icon: def.id === actionId ? icon : isDockIcon(existing?.icon) ? existing.icon : def.icon,
      hotkey: existing?.hotkey ?? def.shortcut,
    };
  });
  return {
    collapsed: layout.collapsed,
    sidebarCollapsed: layout.sidebarCollapsed ?? false,
    actions,
  };
}

export function notifyDockPrefsUpdated(layout?: DockLayout) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(DOCK_PREFS_UPDATED_EVENT, { detail: layout }));
}

export function isDockLayout(value: unknown): value is DockLayout {
  return Boolean(value && typeof value === "object" && Array.isArray((value as DockLayout).actions));
}

type StoredDockPrefs = {
  workspaces?: Record<string, DockLayout>;
};

export function readStoredDockLayout(stored: unknown, workspaceId: string): DockLayout {
  if (!stored || typeof stored !== "object") return DEFAULT_DOCK_LAYOUT;
  const record = stored as StoredDockPrefs & DockLayout;
  if (isDockLayout(record.workspaces?.[workspaceId])) {
    return record.workspaces[workspaceId];
  }
  if (isDockLayout(record)) return record;
  return DEFAULT_DOCK_LAYOUT;
}

export function writeStoredDockLayout(
  stored: unknown,
  workspaceId: string,
  layout: DockLayout
): StoredDockPrefs & Partial<DockLayout> {
  const record =
    stored && typeof stored === "object" ? (stored as StoredDockPrefs & Partial<DockLayout>) : {};
  return {
    ...record,
    workspaces: {
      ...(record.workspaces ?? {}),
      [workspaceId]: layout,
    },
  };
}
