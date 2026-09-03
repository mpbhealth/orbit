"use client";

import { useReducedMotion } from "framer-motion";
import { FeatureDemo } from "@/components/learn/FeatureDemo";
import { resolveLessonMedia } from "@/lib/learn/media";

export function LessonMedia({
  title,
  videoUrl,
  demo,
}: {
  title: string;
  videoUrl?: string;
  demo: string;
}) {
  const reduce = useReducedMotion();
  const media = resolveLessonMedia(videoUrl);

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
          Motion recap
        </p>
      )}
      <FeatureDemo demo={demo} />
    </div>
  );
}
