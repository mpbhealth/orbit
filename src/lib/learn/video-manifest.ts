/** Lesson IDs that have a real product clip on disk under /public/media/learn. */
export const HOSTED_LESSON_VIDEOS = new Set<string>([
  "start.welcome",
  "start.workspace",
  "station.overview",
  "boards.table",
]);

export function lessonVideoPath(lessonId: string): string {
  return `/media/learn/${lessonId.replace(/\./g, "-")}.webm`;
}

export function hasHostedLessonVideo(lessonId: string): boolean {
  return HOSTED_LESSON_VIDEOS.has(lessonId);
}
