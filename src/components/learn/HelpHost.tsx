"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { PageTour } from "@/components/learn/PageTour";

export function HelpHost() {
  const pathname = usePathname();
  const hideFloating =
    pathname.startsWith("/learn") ||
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
    pathname.startsWith("/my-work");

  return (
    <>
      <Suspense fallback={null}>
        <PageTour />
      </Suspense>
      {!hideFloating && (
        <div className="fixed bottom-24 right-4 z-40 lg:bottom-24">
          <div className="rounded-full border border-border bg-card shadow-lg">
            <HelpBeacon />
          </div>
        </div>
      )}
    </>
  );
}
