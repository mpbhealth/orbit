"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Lock } from "lucide-react";
import { canAccessLesson, getLesson } from "@/lib/learn/catalog";
import { lessonIdForPath, tryHrefForLesson } from "@/lib/learn/path-map";
import { spotsForPath } from "@/lib/learn/spots";
import { useHelpOptional } from "@/providers/help-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function ExplainPagePanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const help = useHelpOptional();
  const { currentWorkspace } = useWorkspace();
  const lessonId = lessonIdForPath(pathname);
  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const locked = !lesson || !canAccessLesson(lesson, currentWorkspace?.role);
  const tryHref = lesson && !locked
    ? tryHrefForLesson(lesson.id, currentWorkspace?.id)
    : null;
  const tourHref =
    lesson?.tourId && tryHref
      ? `${tryHref}${tryHref.includes("?") ? "&" : "?"}tour=${lesson.tourId}`
      : null;
  const spots = spotsForPath(pathname).slice(0, 8);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="explain-page-panel">
        <DialogHeader>
          <DialogTitle>Explain this page</DialogTitle>
          <DialogDescription>
            Catalog copy for this screen. Nothing is written or generated here.
          </DialogDescription>
        </DialogHeader>

        {!lesson ? (
          <p className="text-sm text-muted-foreground">
            No lesson is mapped to this page yet. Turn on Learn mode to inspect highlighted controls.
          </p>
        ) : locked ? (
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Lock className="h-4 w-4" />
              {lesson.title}
            </p>
            <p className="mt-2">
              This walkthrough is for workspace owners and admins.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold">{lesson.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                {lesson.summary}
              </p>
              {lesson.mondayHint ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">From monday.com: </span>
                  {lesson.mondayHint}
                </p>
              ) : null}
            </div>
            <ol className="space-y-3">
              {lesson.steps.map((step, index) => (
                <li key={step.title}>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                    Step {index + 1}
                  </p>
                  <p className="text-sm font-medium">{step.title}</p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
            {spots.length > 0 ? (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Controls on this page
                </p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  {spots.map((spot) => (
                    <li key={spot.id}>{spot.title}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              void help?.setLearnMode(true);
              onOpenChange(false);
            }}
          >
            Turn on Learn mode
          </Button>
          {lesson && !locked ? (
            <Button asChild variant="outline" onClick={() => onOpenChange(false)}>
              <Link href={`/learn/${lesson.id}`}>
                <BookOpen className="h-4 w-4" />
                Open full lesson
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" onClick={() => onOpenChange(false)}>
              <Link href="/learn">Learning Center</Link>
            </Button>
          )}
          {tourHref && (
            <Button asChild onClick={() => onOpenChange(false)}>
              <Link href={tourHref}>Start page tour</Link>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
