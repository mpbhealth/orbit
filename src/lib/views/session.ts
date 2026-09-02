import {
  emptyViewConfig,
  parseViewConfig,
  type BoardDisplay,
  type ViewConfig,
} from "@/lib/views/config";

const storageKey = (boardId: string) => `orbit:board-view:${boardId}`;

export interface BoardViewSession {
  viewId: string | null;
  config: ViewConfig;
}

export function readBoardViewSession(
  boardId: string,
  display: BoardDisplay
): BoardViewSession {
  if (typeof window === "undefined") {
    return { viewId: null, config: emptyViewConfig(display) };
  }

  try {
    const raw = window.sessionStorage.getItem(storageKey(boardId));
    if (!raw) {
      return { viewId: null, config: emptyViewConfig(display) };
    }
    const parsed = JSON.parse(raw) as { viewId?: string | null; config?: unknown };
    const config = parseViewConfig((parsed.config ?? {}) as never);
    return {
      viewId: parsed.viewId ?? null,
      config: { ...config, display: config.display ?? display },
    };
  } catch {
    return { viewId: null, config: emptyViewConfig(display) };
  }
}

export function writeBoardViewSession(boardId: string, session: BoardViewSession): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(storageKey(boardId), JSON.stringify(session));
}
