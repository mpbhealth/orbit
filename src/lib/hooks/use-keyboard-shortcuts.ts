"use client";

import { useEffect, useCallback } from "react";

export interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
  handler: () => void;
  description?: string;
  group?: string;
}

/**
 * Hook for registering keyboard shortcuts
 */
export function useKeyboardShortcuts(shortcuts: ShortcutConfig[]) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in input fields
      const target = event.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        // Allow Escape to work in inputs
        if (event.key !== "Escape") {
          return;
        }
      }

      for (const shortcut of shortcuts) {
        const keyMatches = event.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatches = shortcut.ctrl ? event.ctrlKey : !event.ctrlKey;
        const metaMatches = shortcut.meta ? event.metaKey : !event.metaKey;
        const shiftMatches = shortcut.shift ? event.shiftKey : !event.shiftKey;
        const altMatches = shortcut.alt ? event.altKey : !event.altKey;

        // For meta/ctrl shortcuts, allow either
        const modifierMatches =
          shortcut.ctrl || shortcut.meta
            ? (shortcut.ctrl && event.ctrlKey) || (shortcut.meta && event.metaKey)
            : ctrlMatches && metaMatches;

        if (keyMatches && modifierMatches && shiftMatches && altMatches) {
          event.preventDefault();
          shortcut.handler();
          return;
        }
      }
    },
    [shortcuts]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);
}

/**
 * Common keyboard shortcuts for the application
 */
export const COMMON_SHORTCUTS = [
  {
    key: "k",
    meta: true,
    description: "Open command palette",
    group: "General",
  },
  {
    key: "/",
    meta: true,
    description: "Show keyboard shortcuts",
    group: "General",
  },
  {
    key: "Escape",
    description: "Close dialog or deselect",
    group: "General",
  },
  {
    key: "n",
    description: "Create new item (when in table view)",
    group: "Items",
  },
  {
    key: "e",
    description: "Edit selected item",
    group: "Items",
  },
  {
    key: "Delete",
    description: "Delete selected item",
    group: "Items",
  },
  {
    key: "Enter",
    description: "Open item drawer",
    group: "Items",
  },
  {
    key: "ArrowUp",
    description: "Navigate up",
    group: "Navigation",
  },
  {
    key: "ArrowDown",
    description: "Navigate down",
    group: "Navigation",
  },
  {
    key: "g then b",
    description: "Go to boards",
    group: "Navigation",
  },
  {
    key: "g then d",
    description: "Go to dashboard",
    group: "Navigation",
  },
];




