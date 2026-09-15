"use client";

import Link from "next/link";
import { ArrowLeft, CheckCircle2, ExternalLink, Play } from "lucide-react";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { LearnModeToggle } from "@/components/learn/LearnModeToggle";
import { LessonMedia } from "@/components/learn/LessonMedia";
import { canAccessLesson } from "@/lib/learn/catalog";
import { tryHrefForLesson } from "@/lib/learn/path-map";
import type { Lesson } from "@/lib/learn/types";
import { useHelp } from "@/providers/help-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
  const { currentWorkspace } = useWorkspace();
  const { completeLesson, isLessonComplete, isLessonUpdated } = useHelp();
  const done = isLessonComplete(lesson.id);
  const updated = isLessonUpdated(lesson.id, lesson.version);
  const locked = !canAccessLesson(lesson, currentWorkspace?.role);
  const tryHref = locked ? null : tryHrefForLesson(lesson.id, currentWorkspace?.id);
  const tourHref = lesson.tourId && tryHref
    ? `${tryHref}${tryHref.includes("?") ? "&" : "?"}tour=${lesson.tourId}`
    : null;

  return (
    <article className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link
            href="/learn"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3"
          >
            <ArrowLeft className="h-4 w-4" />
            All lessons
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{lesson.title}</h1>
            {done && !updated && (
              <Badge variant="done">Done</Badge>
            )}
            {updated && <Badge variant="review">Updated</Badge>}
            {lesson.requiredRole === "admin" && <Badge variant="outline">Admin</Badge>}
            {locked && <Badge variant="secondary">Locked</Badge>}
          </div>
          <p className="text-muted-foreground mt-2 max-w-2xl">{lesson.summary}</p>
          {locked && (
            <p className="text-sm text-muted-foreground mt-2">
              This lesson is for workspace owners and admins. Ask an admin to invite you with that role, or pick a different lesson.
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1">{lesson.minutes} min · v{lesson.version}</p>
        </div>
        <div className="flex items-center gap-2">
          <LearnModeToggle />
          <HelpBeacon lessonId={lesson.id} />
        </div>
      </div>

      {!locked && (
        <>
          {lesson.mondayHint ? (
            <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">From monday.com: </span>
              {lesson.mondayHint}
            </p>
          ) : null}
          <LessonMedia
            title={lesson.title}
            lessonId={lesson.id}
            videoUrl={lesson.videoUrl}
            tourId={lesson.tourId}
          />
        </>
      )}

      {!locked && <ol className="space-y-4">
        {lesson.steps.map((step, index) => (
          <li key={step.title} className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Step {index + 1}
            </p>
            <h2 className="text-base font-semibold mt-1">{step.title}</h2>
            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{step.body}</p>
          </li>
        ))}
      </ol>}

      {!locked && <div className="flex flex-wrap items-center gap-3">
        {tourHref && (
          <Button asChild>
            <Link href={tourHref}>
              <Play className="h-4 w-4" />
              Try it on this page
            </Link>
          </Button>
        )}
        {!tourHref && tryHref && (
          <Button asChild variant="outline">
            <Link href={tryHref}>
              <ExternalLink className="h-4 w-4" />
              Open the page
            </Link>
          </Button>
        )}
        {!tryHref && (
          <p className="text-sm text-muted-foreground">
            Create or select a workspace to try this on a live page.
          </p>
        )}
        <Button
          variant={done && !updated ? "secondary" : "default"}
          onClick={() => void completeLesson(lesson.id, lesson.version)}
        >
          <CheckCircle2 className="h-4 w-4" />
          {done && !updated ? "Completed" : updated ? "Mark as reviewed" : "Mark complete"}
        </Button>
        {tourHref && (
          <Button variant="ghost" asChild>
            <Link href={tourHref}>Replay page tour</Link>
          </Button>
        )}
      </div>}
    </article>
  );
}
