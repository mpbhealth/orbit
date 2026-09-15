"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, CircleHelp, GraduationCap, Map, MessageSquareText } from "lucide-react";
import { getLesson } from "@/lib/learn/catalog";
import { requestExplainPage } from "@/lib/learn/media";
import { lessonIdForPath, tryHrefForLesson } from "@/lib/learn/path-map";
import { useHelpOptional } from "@/providers/help-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function HelpBeacon({ lessonId }: { lessonId?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const help = useHelpOptional();
  const { currentWorkspace } = useWorkspace();
  const id = lessonId ?? lessonIdForPath(pathname);
  const lesson = id ? getLesson(id) : undefined;
  const tryHref = lesson
    ? tryHrefForLesson(lesson.id, currentWorkspace?.id)
    : null;
  const tourHref =
    lesson?.tourId && tryHref
      ? `${tryHref}${tryHref.includes("?") ? "&" : "?"}tour=${lesson.tourId}`
      : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-foreground/80 hover:text-foreground"
          aria-label={lesson ? `Help: ${lesson.title}` : "Help"}
          data-testid="help-beacon"
        >
          <CircleHelp className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem
          onSelect={() => requestExplainPage()}
          data-testid="explain-this-page"
        >
          <MessageSquareText className="h-4 w-4" />
          Explain this page
        </DropdownMenuItem>
        {lesson ? (
          <DropdownMenuItem asChild>
            <Link href={`/learn/${lesson.id}`}>
              <BookOpen className="h-4 w-4" />
              Open lesson
            </Link>
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem asChild>
            <Link href="/learn">
              <BookOpen className="h-4 w-4" />
              Learning Center
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onSelect={() => {
            void help?.setLearnMode(!help.learnMode);
          }}
        >
          <GraduationCap className="h-4 w-4" />
          {help?.learnMode ? "Turn off Learn mode" : "Turn on Learn mode"}
        </DropdownMenuItem>
        {tourHref && lesson && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                if (lesson.tourId) help?.startTour(lesson.tourId);
                router.push(tourHref);
              }}
            >
              <Map className="h-4 w-4" />
              Start page tour
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
