"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Lock, Search } from "lucide-react";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";
import { GettingStartedCard } from "@/components/learn/GettingStartedCard";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { LearnModeToggle } from "@/components/learn/LearnModeToggle";
import { canAccessLesson, getLessonsByTrack, searchLessons } from "@/lib/learn/catalog";
import { ROLE_LEARNING_PATHS } from "@/lib/learn/role-paths";
import type { Lesson } from "@/lib/learn/types";
import { useHelp } from "@/providers/help-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";

function LessonRow({
  lesson,
  complete,
  updated,
  locked,
}: {
  lesson: Lesson;
  complete: boolean;
  updated: boolean;
  locked: boolean;
}) {
  const body = (
    <>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-foreground">{lesson.title}</p>
          {complete && !updated && <Badge variant="done">Done</Badge>}
          {updated && <Badge variant="review">Updated</Badge>}
          {lesson.requiredRole === "admin" && <Badge variant="outline">Admin</Badge>}
          {locked && <Badge variant="secondary">Locked</Badge>}
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {locked
            ? "Workspace owner or admin role required."
            : lesson.summary}
        </p>
      </div>
      <p className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
        {locked && <Lock className="h-3 w-3" />}
        {lesson.minutes} min
      </p>
    </>
  );

  if (locked) {
    return (
      <div
        data-testid="admin-lesson-locked"
        className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card/70 px-4 py-3 opacity-80"
      >
        {body}
      </div>
    );
  }

  return (
    <Link
      href={`/learn/${lesson.id}`}
      className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:bg-muted/40"
    >
      {body}
    </Link>
  );
}

export function LearnCatalog() {
  const [query, setQuery] = useState("");
  const { isLessonComplete, isLessonUpdated } = useHelp();
  const { currentWorkspace } = useWorkspace();
  const tracks = getLessonsByTrack();
  const role = currentWorkspace?.role;
  const results = useMemo(() => searchLessons(query), [query]);
  const continueLesson = results.find(
    (lesson) =>
      canAccessLesson(lesson, role) &&
      (!isLessonComplete(lesson.id) || isLessonUpdated(lesson.id, lesson.version))
  );

  return (
    <div className="orbit-page max-w-5xl space-y-8">
      <ChecklistOnVisit itemId="monday" />
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Learning Center</h1>
              <p className="text-sm text-muted-foreground">
                Tutorials, page tours, and a checklist — progress saves to your account.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LearnModeToggle />
            <HelpBeacon />
          </div>
        </div>
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search lessons"
            className="pl-9"
          />
        </div>
      </header>

      {!query && (
        <section
          data-testid="monday-migrate-card"
          className="rounded-2xl border border-border bg-card p-5"
        >
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Coming from monday.com?
          </p>
          <h2 className="mt-1 text-lg font-semibold">Map the words, then import</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Boards, items, views, and My Work keep the same jobs. Start with the map, then run the importer.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/learn/migrate.monday" className="text-sm font-medium text-primary hover:underline">
              Monday → Orbit map
            </Link>
            <Link href="/learn/migrate.import" className="text-sm font-medium text-primary hover:underline">
              Import a Monday board
            </Link>
          </div>
        </section>
      )}

      {continueLesson && !query && (
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Continue</p>
          <Link href={`/learn/${continueLesson.id}`} className="mt-1 block">
            <p className="text-lg font-semibold">{continueLesson.title}</p>
            <p className="text-sm text-muted-foreground">{continueLesson.summary}</p>
          </Link>
        </section>
      )}

      <GettingStartedCard />

      <section className="space-y-3">
        <h2 className="text-base font-semibold">Role paths</h2>
        <p className="text-sm text-muted-foreground">
          Suggested lessons by Station role. Change your role from Station settings.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(ROLE_LEARNING_PATHS).map(([key, path]) => (
            <div key={key} className="rounded-xl border border-border bg-card p-4">
              <p className="font-medium">{path.label}</p>
              <ul className="mt-2 space-y-1">
                {path.lessonIds.map((id) => {
                  const lesson = results.find((item) => item.id === id);
                  if (!lesson) return null;
                  const locked = !canAccessLesson(lesson, role);
                  return (
                    <li key={id}>
                      {locked ? (
                        <span className="text-sm text-muted-foreground">{lesson.title} (admin)</span>
                      ) : (
                      <Link
                        href={`/learn/${id}`}
                        className={cn(
                          "text-sm hover:underline",
                          isLessonComplete(id) ? "text-muted-foreground" : "text-foreground"
                        )}
                      >
                        {lesson.title}
                      </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        {currentWorkspace && (
          <Link
            href={`/workspaces/${currentWorkspace.id}/station?changeRole=1`}
            className="inline-block text-sm font-medium text-primary hover:underline"
          >
            Change my Station role
          </Link>
        )}
      </section>

      {query ? (
        <section className="space-y-2">
          <h2 className="text-base font-semibold">Results</h2>
          {results.length === 0 ? (
            <p className="text-sm text-muted-foreground">No lessons match “{query}”.</p>
          ) : (
            results.map((lesson) => (
              <LessonRow
                key={lesson.id}
                lesson={lesson}
                complete={isLessonComplete(lesson.id)}
                updated={isLessonUpdated(lesson.id, lesson.version)}
                locked={!canAccessLesson(lesson, role)}
              />
            ))
          )}
        </section>
      ) : (
        tracks.map((track) => (
          <section key={track.track} className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{track.label}</h2>
              <p className="text-xs text-muted-foreground">
                {track.lessons.filter((lesson) => isLessonComplete(lesson.id)).length}/
                {track.lessons.length}
              </p>
            </div>
            <div className="space-y-2">
              {track.lessons.map((lesson) => (
                <LessonRow
                  key={lesson.id}
                  lesson={lesson}
                  complete={isLessonComplete(lesson.id)}
                  updated={isLessonUpdated(lesson.id, lesson.version)}
                  locked={!canAccessLesson(lesson, role)}
                />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
