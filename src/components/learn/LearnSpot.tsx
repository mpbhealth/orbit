"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { getSpot } from "@/lib/learn/spots";
import { getLesson } from "@/lib/learn/catalog";
import { MONDAY_HINTS } from "@/lib/learn/monday-hints";
import { tryHrefForLesson } from "@/lib/learn/path-map";
import { useHelpOptional } from "@/providers/help-provider";
import { useWorkspaceOptional } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils/cn";

export function LearnSpot({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  const help = useHelpOptional();
  const workspace = useWorkspaceOptional();
  const spot = getSpot(id);
  const learnMode = Boolean(help?.learnMode);
  const [hover, setHover] = useState(false);
  const [open, setOpen] = useState(false);

  if (!spot || !learnMode) {
    return <>{children}</>;
  }

  const mondayHint = spot.mondayHint ?? MONDAY_HINTS[spot.lessonId];
  const lesson = getLesson(spot.lessonId);
  const tryHref = tryHrefForLesson(spot.lessonId, workspace?.currentWorkspace?.id);
  const tourHref =
    lesson?.tourId && tryHref
      ? `${tryHref}${tryHref.includes("?") ? "&" : "?"}tour=${lesson.tourId}`
      : null;

  return (
    <div
      className={cn("relative", className)}
      data-learn-spot={id}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="rounded-md ring-2 ring-primary/35 ring-offset-1 ring-offset-background">
        {children}
      </div>
      <button
        type="button"
        className="absolute -right-1.5 -top-1.5 z-[70] flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm hover:bg-muted"
        aria-label={`Learn: ${spot.title}`}
        data-testid={`learn-spot-chip-${id}`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <CircleHelp className="h-3 w-3" />
      </button>
      {hover && !open ? (
        <div
          role="tooltip"
          data-testid={`learn-spot-hover-${id}`}
          className="pointer-events-none absolute left-0 top-full z-[80] mt-2 w-64 rounded-xl border border-border bg-card p-3 text-left shadow-lg"
        >
          <p className="text-sm font-semibold text-foreground">{spot.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{spot.body}</p>
          {mondayHint ? (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">From monday.com: </span>
              {mondayHint}
            </p>
          ) : null}
        </div>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md" data-testid={`learn-spot-dialog-${id}`}>
          <DialogHeader>
            <DialogTitle>{spot.title}</DialogTitle>
            <DialogDescription>{spot.body}</DialogDescription>
          </DialogHeader>
          {mondayHint ? (
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">From monday.com: </span>
              {mondayHint}
            </p>
          ) : null}
          <DialogFooter className="gap-2 sm:justify-between">
            <Button asChild variant="outline" onClick={() => setOpen(false)}>
              <Link href={`/learn/${spot.lessonId}`}>Open lesson</Link>
            </Button>
            {tourHref ? (
              <Button asChild onClick={() => setOpen(false)}>
                <Link href={tourHref}>Start page tour</Link>
              </Button>
            ) : tryHref ? (
              <Button asChild variant="secondary" onClick={() => setOpen(false)}>
                <Link href={tryHref}>Open the page</Link>
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
