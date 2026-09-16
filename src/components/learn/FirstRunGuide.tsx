"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Rocket, X } from "lucide-react";
import { useHelp } from "@/providers/help-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { APP, workspacePath } from "@/lib/nav";

const HIDDEN_PREFIXES = ["/learn", "/onboarding", "/login", "/signup"];

export function FirstRunGuide() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { currentWorkspace } = useWorkspace();
  const { state, startTourId, isTourComplete, isTipDismissed, dismissTip, learnMode, setLearnMode } = useHelp();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;
  if (!currentWorkspace) return null;
  if (startTourId || searchParams.get("tour")) return null;
  if (HIDDEN_PREFIXES.some((prefix) => pathname.includes(prefix))) return null;
  if (isTipDismissed("first-run-guide")) return null;

  const roleDone = Boolean(state.onboarding_completed_at || state.checklist.role);
  const tourDone = isTourComplete("welcome.station-dock") || Boolean(state.checklist.tour);
  const boardDone = Boolean(state.checklist.board);
  const itemDone = Boolean(state.checklist.item);

  if (roleDone && tourDone && boardDone && itemDone) return null;

  const next = !roleDone
    ? {
        title: "Pick a Station role",
        body: "Choose a role so Station is laid out for how you work.",
        href: workspacePath(currentWorkspace.id, "onboarding"),
        label: "Choose role",
      }
    : !learnMode && !isTipDismissed("learn-mode-nudge")
      ? {
          title: "Turn on Learn mode",
          body: "Hover highlighted controls to see how each one is used. Esc turns it off.",
          href: workspacePath(currentWorkspace.id, "station"),
          label: "Turn on Learn mode",
          onClick: () => {
            void dismissTip("learn-mode-nudge");
            void setLearnMode(true);
          },
        }
    : !tourDone
      ? {
          title: "Take the Station tour",
          body: "A short walk through the dock, zones, and Command OS.",
          href: `${workspacePath(currentWorkspace.id, "station")}?tour=welcome.station-dock`,
          label: "Start tour",
        }
      : !boardDone
        ? {
          title: "Create or open a board",
          body: "Boards hold the work. Create one if the list is empty, then use the open icon on a row.",
          href: workspacePath(currentWorkspace.id, "boards"),
          label: "Go to boards",
          }
        : {
            title: "Open a board row",
            body: "Click the open icon on a row — the name still edits inline.",
            href: workspacePath(currentWorkspace.id, "boards"),
            label: "Open boards",
          };

  return (
    <div
      data-testid="first-run-guide"
      className="pointer-events-auto fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-40 rounded-2xl border border-border bg-card p-3 shadow-lg sm:left-4 sm:right-auto sm:w-[min(22rem,calc(100vw-2rem))] sm:p-4 lg:bottom-24 lg:left-auto lg:right-16"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <Rocket className="mt-0.5 h-4 w-4 text-primary" />
          <div>
            <p className="text-sm font-semibold">{next.title}</p>
            <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
              {next.body}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          aria-label="Dismiss first-run guide"
          onClick={() => void dismissTip("first-run-guide")}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        {"onClick" in next && next.onClick ? (
          <Button size="sm" onClick={next.onClick}>
            {next.label}
          </Button>
        ) : (
          <Button size="sm" asChild>
            <Link href={next.href}>{next.label}</Link>
          </Button>
        )}
        <Button size="sm" variant="ghost" asChild>
          <Link href={APP.learn}>Learning Center</Link>
        </Button>
      </div>
    </div>
  );
}
