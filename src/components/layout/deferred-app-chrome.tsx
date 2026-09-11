"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { EXPLAIN_PAGE_EVENT } from "@/lib/learn/media";

const CommandDock = dynamic(
  () => import("@/components/orbit/CommandDock").then((mod) => mod.CommandDock),
  { ssr: false }
);

const CommandPalette = dynamic(
  () => import("@/components/layout/command-palette").then((mod) => mod.CommandPalette),
  { ssr: false }
);

const KeyboardShortcutsDialog = dynamic(
  () =>
    import("@/components/layout/keyboard-shortcuts-dialog").then(
      (mod) => mod.KeyboardShortcutsDialog
    ),
  { ssr: false }
);

const AssistantBubble = dynamic(
  () => import("@/components/assistant/assistant-bubble").then((mod) => mod.AssistantBubble),
  { ssr: false }
);

const HelpHost = dynamic(
  () => import("@/components/learn/HelpHost").then((mod) => mod.HelpHost),
  { ssr: false }
);

type OverlayKind = "palette" | "shortcuts" | "explain";

function scheduleIdle(callback: () => void, timeout = 1200) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(callback, 200);
  return () => window.clearTimeout(id);
}

export function DeferredAppChrome() {
  const [overlaysReady, setOverlaysReady] = useState(false);
  const [openedByShortcut, setOpenedByShortcut] = useState<Partial<Record<OverlayKind, boolean>>>(
    {}
  );

  useEffect(() => {
    void import("@/components/layout/command-palette");
    void import("@/components/layout/keyboard-shortcuts-dialog");
    void import("@/components/learn/HelpHost");
    void import("@/components/assistant/assistant-bubble");
  }, []);

  useEffect(() => {
    if (overlaysReady) return;

    const enableOverlays = (kind?: OverlayKind) => {
      if (kind) {
        setOpenedByShortcut((current) => ({ ...current, [kind]: true }));
      }
      setOverlaysReady(true);
    };
    const cancelIdle = scheduleIdle(() => enableOverlays());

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k" &&
        !event.shiftKey &&
        !event.altKey
      ) {
        enableOverlays("palette");
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key === "/") {
        enableOverlays("shortcuts");
        return;
      }
      enableOverlays();
    };

    const onOpenPalette = () => enableOverlays("palette");
    const onOpenShortcuts = () => enableOverlays("shortcuts");
    const onExplainPage = () => enableOverlays("explain");

    const onPointerDown = () => enableOverlays();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("open-command-palette", onOpenPalette);
    document.addEventListener("open-shortcuts-dialog", onOpenShortcuts);
    window.addEventListener(EXPLAIN_PAGE_EVENT, onExplainPage);

    return () => {
      cancelIdle();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("open-command-palette", onOpenPalette);
      document.removeEventListener("open-shortcuts-dialog", onOpenShortcuts);
      window.removeEventListener(EXPLAIN_PAGE_EVENT, onExplainPage);
    };
  }, [overlaysReady]);

  return (
    <>
      <CommandDock />
      <AssistantBubble />
      {overlaysReady ? (
        <>
          <CommandPalette defaultOpen={Boolean(openedByShortcut.palette)} />
          <KeyboardShortcutsDialog defaultOpen={Boolean(openedByShortcut.shortcuts)} />
          <HelpHost defaultExplainOpen={Boolean(openedByShortcut.explain)} />
        </>
      ) : null}
    </>
  );
}
