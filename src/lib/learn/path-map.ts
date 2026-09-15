import { resolveTryPath } from "@/lib/nav";
import { LESSONS } from "./catalog";

const PATH_LESSONS: { test: RegExp; lessonId: string }[] = [
  { test: /\/learn/, lessonId: "start.welcome" },
  { test: /^\/forms\//, lessonId: "forms.public" },
  { test: /^\/join\//, lessonId: "join.share" },
  { test: /\/profile/, lessonId: "profile.account" },
  { test: /\/home/, lessonId: "start.workspace" },
  { test: /\/station/, lessonId: "station.overview" },
  { test: /\/onboarding/, lessonId: "start.workspace" },
  { test: /\/my-work/, lessonId: "mywork.inbox" },
  { test: /\/notifications/, lessonId: "notifications.inbox" },
  { test: /\/boards\/[^/]+\/kanban/, lessonId: "boards.kanban" },
  { test: /\/boards\/[^/]+\/calendar/, lessonId: "boards.calendar" },
  { test: /\/boards\/[^/]+\/timeline/, lessonId: "boards.timeline" },
  { test: /\/boards\/[^/]+\/(chart|workload)/, lessonId: "boards.chart" },
  { test: /\/boards\/[^/]+\/forms/, lessonId: "boards.forms" },
  { test: /\/boards\/[^/]+/, lessonId: "boards.table" },
  { test: /\/boards\/?$/, lessonId: "boards.table" },
  { test: /\/saved-views/, lessonId: "boards.views" },
  { test: /\/quicklinks/, lessonId: "quicklinks.galaxy" },
  { test: /\/calendar/, lessonId: "calendar.workspace" },
  { test: /\/announcements/, lessonId: "announce.read" },
  { test: /\/admin\/broadcasts/, lessonId: "announce.write" },
  { test: /\/messages/, lessonId: "messages.channels" },
  { test: /\/mail/, lessonId: "mail.inbox" },
  { test: /\/docs/, lessonId: "docs.workspace" },
  { test: /\/import/, lessonId: "migrate.import" },
  { test: /\/recycle-bin/, lessonId: "boards.recycle" },
  { test: /\/automations/, lessonId: "automations.builder" },
  { test: /\/templates/, lessonId: "templates.gallery" },
  { test: /\/dashboard/, lessonId: "dashboard.kpis" },
  { test: /\/settings/, lessonId: "admin.settings" },
  { test: /\/admin\/tools/, lessonId: "admin.tools" },
  { test: /\/admin\/integrations/, lessonId: "admin.integrations" },
  { test: /\/webhooks/, lessonId: "admin.webhooks" },
];

/** Mapped lesson for a route, or null when the path is not in the catalog. `/learn` is the only start.welcome fallback. */
export function lessonIdForPath(pathname: string): string | null {
  const match = PATH_LESSONS.find((entry) => entry.test.test(pathname));
  return match?.lessonId ?? null;
}

export function tryHrefForLesson(lessonId: string, workspaceId?: string | null): string | null {
  const lesson = LESSONS.find((item) => item.id === lessonId);
  if (!lesson?.tryPath) return null;
  return resolveTryPath(lesson.tryPath, workspaceId);
}

export function isLearnIndexPath(pathname: string): boolean {
  return pathname === "/learn" || pathname === "/learn/";
}
