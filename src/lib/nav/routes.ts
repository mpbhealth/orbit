import { boardDisplayPath, type BoardDisplay } from "@/lib/views/config";

/** Global app routes that do not need a workspace id. */
export const APP = {
  root: "/",
  home: "/home",
  login: "/login",
  signup: "/signup",
  forgotPassword: "/forgot-password",
  updatePassword: "/auth/update-password",
  myWork: "/my-work",
  notifications: "/notifications",
  learn: "/learn",
  profile: "/profile",
} as const;

const GLOBAL_TRY_PATHS = new Set<string>([
  APP.myWork,
  APP.notifications,
  APP.home,
  APP.learn,
  APP.profile,
]);

export function lessonPath(lessonId: string): string {
  return `${APP.learn}/${lessonId}`;
}

export function publicFormPath(slug: string): string {
  return `/forms/${slug}`;
}

export function workspacePath(workspaceId: string, rest: string): string {
  const trimmed = rest.replace(/^\/+/, "");
  return `/workspaces/${workspaceId}/${trimmed}`;
}

export function boardPath(
  workspaceId: string,
  boardId: string,
  display: BoardDisplay = "table"
): string {
  return boardDisplayPath(workspaceId, boardId, display);
}

export function workspaceDocsPath(workspaceId: string): string {
  return workspacePath(workspaceId, "docs");
}

export function workDocPath(workspaceId: string, docId: string): string {
  return workspacePath(workspaceId, `docs/${docId}`);
}

export function boardFormsPath(workspaceId: string, boardId: string): string {
  return `${boardPath(workspaceId, boardId)}/forms`;
}

export function boardFormNewPath(workspaceId: string, boardId: string): string {
  return `${boardFormsPath(workspaceId, boardId)}/new`;
}

export function boardFormEditPath(
  workspaceId: string,
  boardId: string,
  formId: string
): string {
  return `${boardFormsPath(workspaceId, boardId)}/${formId}/edit`;
}

/**
 * Resolve a Learn catalog tryPath (`/station`, `/my-work`, …) to a live href.
 */
export function resolveTryPath(
  tryPath: string,
  workspaceId?: string | null
): string | null {
  if (GLOBAL_TRY_PATHS.has(tryPath) || tryPath.startsWith(`${APP.learn}/`)) {
    return tryPath;
  }
  if (!workspaceId) return null;
  return workspacePath(workspaceId, tryPath);
}

export const WORKSPACE_PAGES = [
  "station",
  "onboarding",
  "boards",
  "recycle-bin",
  "announcements",
  "messages",
  "mail",
  "quicklinks",
  "docs",
  "dashboard",
  "saved-views",
  "automations",
  "calendar",
  "templates",
  "import",
  "webhooks",
  "settings",
  "admin/broadcasts",
  "admin/tools",
  "admin/integrations",
] as const;

export type WorkspacePage = (typeof WORKSPACE_PAGES)[number];
