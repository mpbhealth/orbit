import { boardPath, workspacePath } from "@/lib/nav/routes";

const STORAGE_PREFIX = "orbit-last-board:";

export function lastBoardStorageKey(workspaceId: string): string {
  return `${STORAGE_PREFIX}${workspaceId}`;
}

export function getLastBoardId(workspaceId: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(lastBoardStorageKey(workspaceId));
}

export function setLastBoardId(workspaceId: string, boardId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(lastBoardStorageKey(workspaceId), boardId);
}

export function workspaceLandingPath(workspaceId: string): string {
  const lastBoardId = getLastBoardId(workspaceId);
  return lastBoardId
    ? boardPath(workspaceId, lastBoardId)
    : workspacePath(workspaceId, "boards");
}

const BOARD_PATH =
  /^\/workspaces\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/boards\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;

export function rememberBoardFromPath(pathname: string): void {
  const match = pathname.match(BOARD_PATH);
  if (!match) return;
  setLastBoardId(match[1], match[2]);
}
