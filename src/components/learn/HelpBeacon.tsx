"use client";

import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { getLesson } from "@/lib/learn/catalog";
import { lessonIdForPath } from "@/lib/learn/path-map";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePathname } from "next/navigation";

export function HelpBeacon({ lessonId }: { lessonId?: string }) {
  const pathname = usePathname();
  const id = lessonId ?? lessonIdForPath(pathname);
  const lesson = getLesson(id);

  if (!lesson) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-foreground/80 hover:text-foreground"
          aria-label={`Help: ${lesson.title}`}
        >
          <Link href={`/learn/${lesson.id}`}>
            <CircleHelp className="h-4 w-4" />
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>Learn: {lesson.title}</TooltipContent>
    </Tooltip>
  );
}
