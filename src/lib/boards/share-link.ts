import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  return (
    process.env.MAIL_TOKEN_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "orbit-board-share-dev"
  );
}

export function boardShareToken(boardId: string): string {
  const sig = createHmac("sha256", secret()).update(boardId).digest("base64url").slice(0, 22);
  return `${sig}.${boardId}`;
}

export function parseBoardShareToken(token: string): string | null {
  const dot = token.indexOf(".");
  if (dot === -1) return null;
  const sig = token.slice(0, dot);
  const boardId = token.slice(dot + 1);
  if (!boardId) return null;
  const expected = boardShareToken(boardId).slice(0, 22);
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  return boardId;
}

export function boardSharePath(token: string): string {
  return `/join/board/${encodeURIComponent(token)}`;
}
