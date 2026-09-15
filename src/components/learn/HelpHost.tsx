"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ExplainPagePanel } from "@/components/learn/ExplainPagePanel";
import { FirstRunGuide } from "@/components/learn/FirstRunGuide";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { PageTour } from "@/components/learn/PageTour";
import { EXPLAIN_PAGE_EVENT } from "@/lib/learn/media";
import { useHelpOptional } from "@/providers/help-provider";

export function HelpHost({
  defaultExplainOpen = false,
}: {
  defaultExplainOpen?: boolean;
} = {}) {
  const pathname = usePathname();
  const help = useHelpOptional();
  const [explainOpen, setExplainOpen] = useState(defaultExplainOpen);
  const hideFloating =
    pathname.startsWith("/learn") ||
    pathname.startsWith("/profile") ||
    pathname.includes("/boards") ||
    pathname.includes("/notifications") ||
    pathname.includes("/settings") ||
    pathname.includes("/saved-views") ||
    pathname.includes("/recycle-bin") ||
    pathname.includes("/announcements") ||
    pathname.includes("/admin/broadcasts") ||
    pathname.includes("/templates") ||
    pathname.includes("/webhooks") ||
    pathname.includes("/forms") ||
    pathname.includes("/docs") ||
    pathname.includes("/import") ||
    pathname.startsWith("/my-work");

  useEffect(() => {
    const open = () => setExplainOpen(true);
    window.addEventListener(EXPLAIN_PAGE_EVENT, open);
    return () => window.removeEventListener(EXPLAIN_PAGE_EVENT, open);
  }, []);

  useEffect(() => {
    if (!help) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "l" || !event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      void help.setLearnMode(!help.learnMode);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [help]);

  return (
    <>
      <Suspense fallback={null}>
        <PageTour />
      </Suspense>
      <ExplainPagePanel open={explainOpen} onOpenChange={setExplainOpen} />
      <Suspense fallback={null}>
        <FirstRunGuide />
      </Suspense>
      {!hideFloating && (
        <div className="fixed bottom-24 right-4 z-40 lg:right-[4.75rem]">
          <div className="rounded-full border border-border bg-card shadow-lg">
            <HelpBeacon />
          </div>
        </div>
      )}
    </>
  );
}
