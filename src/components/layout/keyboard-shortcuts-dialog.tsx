"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { COMMON_SHORTCUTS } from "@/lib/hooks/use-keyboard-shortcuts";

interface ShortcutItem {
  key: string;
  description: string;
  group: string;
}

export function KeyboardShortcutsDialog({
  defaultOpen = false,
}: { defaultOpen?: boolean } = {}) {
  const [open, setOpen] = useState(defaultOpen);

  // Listen for Cmd+/ to open shortcuts dialog
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    const openDialog = () => setOpen(true);
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("open-shortcuts-dialog", openDialog);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("open-shortcuts-dialog", openDialog);
    };
  }, []);

  // Group shortcuts by category
  const shortcutsByGroup = COMMON_SHORTCUTS.reduce((acc, shortcut) => {
    const group = shortcut.group || "Other";
    if (!acc[group]) {
      acc[group] = [];
    }
    acc[group].push(shortcut);
    return acc;
  }, {} as Record<string, ShortcutItem[]>);

  const formatKey = (key: string) => {
    const parts = key.split(" ");
    return parts.map((part, i) => {
      if (part === "then") {
        return (
          <span key={i} className="mx-1 text-muted-foreground">
            then
          </span>
        );
      }
      return (
        <kbd
          key={i}
          className="px-1.5 py-0.5 rounded bg-muted border border-border text-xs font-mono"
        >
          {part
            .replace("ArrowUp", "↑")
            .replace("ArrowDown", "↓")
            .replace("ArrowLeft", "←")
            .replace("ArrowRight", "→")
            .replace("Escape", "Esc")
            .replace("Delete", "Del")}
        </kbd>
      );
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Keyboard Shortcuts
            <kbd className="ml-2 px-1.5 py-0.5 rounded bg-muted border border-border text-xs font-mono">
              ⌘ /
            </kbd>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4 max-h-[60vh] overflow-auto">
          {Object.entries(shortcutsByGroup).map(([group, shortcuts]) => (
            <div key={group}>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">
                {group}
              </h3>
              <div className="space-y-2">
                {shortcuts.map((shortcut) => (
                  <div
                    key={shortcut.key}
                    className="flex items-center justify-between py-1"
                  >
                    <span className="text-sm">{shortcut.description}</span>
                    <div className="flex items-center gap-1">
                      {formatKey(shortcut.key)}
                    </div>
                  </div>
                ))}
              </div>
              <Separator className="mt-4" />
            </div>
          ))}
        </div>

        <p className="text-xs text-muted-foreground text-center">
          Press <kbd className="px-1 rounded bg-muted border text-xs">Esc</kbd>{" "}
          to close
        </p>
      </DialogContent>
    </Dialog>
  );
}




