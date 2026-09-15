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
    key: "⌘ K",
    description: "Open command palette",
    group: "General",
  },
  {
    key: "⌘ /",
    description: "Show keyboard shortcuts",
    group: "General",
  },
  {
    key: "/",
    description: "Open slash commands",
    group: "General",
  },
  {
    key: "Escape",
    description: "Close dialog, tour, or panel",
    group: "General",
  },
  {
    key: "N",
    description: "Quick Add an item",
    group: "Items",
  },
  {
    key: "F",
    description: "Open Focus mode",
    group: "Items",
  },
  {
    key: "U",
    description: "Open Inbox panel",
    group: "Items",
  },
  {
    key: "Q",
    description: "Open Queues panel",
    group: "Items",
  },
  {
    key: "I",
    description: "Go to Mentions / notifications",
    group: "Navigation",
  },
  {
    key: "M",
    description: "Go to Messages",
    group: "Navigation",
  },
  {
    key: "A",
    description: "Go to Automations",
    group: "Navigation",
  },
  {
    key: "G then S",
    description: "Go to Station",
    group: "Navigation",
  },
  {
    key: "G then B",
    description: "Go to Boards",
    group: "Navigation",
  },
  {
    key: "G then W",
    description: "Go to My Work",
    group: "Navigation",
  },
  {
    key: "G then H",
    description: "Open Learning Center",
    group: "Navigation",
  },
  {
    key: "⌘ K then Explain",
    description: "Explain this page (catalog copy)",
    group: "Help",
  },
  {
    key: "Shift L",
    description: "Toggle Learn mode",
    group: "Help",
  },
  {
    key: "G then Q",
    description: "Go to Quicklinks",
    group: "Navigation",
  },
  {
    key: "G then D",
    description: "Go to Dashboard",
    group: "Navigation",
  },
  {
    key: "G then A",
    description: "Go to Automations",
    group: "Navigation",
  },
];




