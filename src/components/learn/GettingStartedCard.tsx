"use client";

import Link from "next/link";
import { Check, Circle } from "lucide-react";
import { GETTING_STARTED_ITEMS } from "@/lib/learn/checklist";
import { tryHrefForLesson } from "@/lib/learn/path-map";
import { useHelp } from "@/providers/help-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { workspacePath } from "@/lib/nav";
import { cn } from "@/lib/utils/cn";

export function GettingStartedCard({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { state, updateChecklist, isTourComplete } = useHelp();
  const { currentWorkspace } = useWorkspace();
  const items = GETTING_STARTED_ITEMS.filter((item) => item.id !== "invite" || !compact);
  const doneCount = items.filter((item) => state.checklist[item.id]).length;
  const allDone = doneCount === items.length;

  if (allDone && compact) return null;

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold">Getting started</h2>
          <p className="text-sm text-muted-foreground">
            {doneCount} of {items.length} complete
          </p>
        </div>
        {!isTourComplete("welcome.station-dock") && currentWorkspace && (
          <Button size="sm" variant="outline" asChild>
            <Link href={`${workspacePath(currentWorkspace.id, "station")}?tour=welcome.station-dock`}>
              Start tour
            </Link>
          </Button>
        )}
      </div>
      <ul className="space-y-2">
        {items.map((item) => {
          const done = Boolean(state.checklist[item.id]);
          const href = item.href?.startsWith("/learn")
            ? item.href
            : item.href === "/my-work"
              ? "/my-work"
              : tryHrefForLesson("boards.table", currentWorkspace?.id) ?? item.href;
          return (
            <li key={item.id}>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void updateChecklist(item.id, !done)}
                  className="text-muted-foreground hover:text-foreground"
                  aria-label={done ? `Mark ${item.label} incomplete` : `Mark ${item.label} complete`}
                >
                  {done ? (
                    <Check className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>
                <Link
                  href={href || "/learn"}
                  className={cn(
                    "text-sm hover:underline",
                    done ? "text-muted-foreground line-through" : "text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
