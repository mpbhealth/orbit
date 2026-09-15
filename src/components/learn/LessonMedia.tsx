"use client";

import { useState } from "react";
import Link from "next/link";
import { useReducedMotion } from "framer-motion";
import { Play } from "lucide-react";
import { resolveLessonMedia } from "@/lib/learn/media";
import { hasHostedLessonVideo } from "@/lib/learn/video-manifest";
import { tryHrefForLesson } from "@/lib/learn/path-map";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";

export function LessonMedia({
  title,
  lessonId,
  videoUrl,
  tourId,
}: {
  title: string;
  lessonId: string;
  videoUrl?: string;
  tourId?: string;
}) {
  const reduce = useReducedMotion();
  const { currentWorkspace } = useWorkspace();
  const [failed, setFailed] = useState(false);
  const hosted = hasHostedLessonVideo(lessonId);
  const media = hosted && !failed ? resolveLessonMedia(videoUrl) : null;
  const tryHref = tryHrefForLesson(lessonId, currentWorkspace?.id);
  const liveHref =
    tourId && tryHref
      ? `${tryHref}${tryHref.includes("?") ? "&" : "?"}tour=${tourId}`
      : tryHref;

  return (
    <div className="space-y-4">
      {media?.kind === "file" && (
        <div
          data-testid="lesson-video"
          className="overflow-hidden rounded-2xl border border-border bg-black aspect-video"
        >
          <video
            src={media.src}
            title={title}
            controls
            playsInline
            preload={reduce ? "none" : "metadata"}
            className="h-full w-full"
            onError={() => setFailed(true)}
          />
        </div>
      )}
      {media && media.kind !== "file" && (
        <div
          data-testid="lesson-video"
          className="overflow-hidden rounded-2xl border border-border bg-card aspect-video"
        >
          <iframe
            src={media.src}
            title={title}
            className="h-full w-full"
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
      {media && (
        <p className="text-xs uppercase tracking-wider text-muted-foreground">
          Recorded from the live product
        </p>
      )}
      {!media && liveHref && (
        <div
          data-testid="lesson-live-fallback"
          className="rounded-2xl border border-dashed border-border bg-card p-5"
        >
          <p className="text-sm font-medium">Watch it live</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This lesson uses the real product. Open the page
            {tourId ? " and start the tour" : ""} instead of a cartoon recap.
          </p>
          <Button asChild className="mt-3">
            <Link href={liveHref}>
              <Play className="h-4 w-4" />
              {tourId ? "Open page tour" : "Open the page"}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
