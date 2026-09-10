import { describe, expect, it } from "vitest";
import { boardSharePath, boardShareToken, parseBoardShareToken } from "@/lib/boards/share-link";

describe("board share tokens", () => {
  it("round-trips a board id", () => {
    const boardId = "11111111-2222-3333-4444-555555555555";
    const token = boardShareToken(boardId);
    expect(parseBoardShareToken(token)).toBe(boardId);
    expect(boardSharePath(token)).toBe(`/join/board/${encodeURIComponent(token)}`);
  });

  it("rejects a tampered signature or missing board id", () => {
    const token = boardShareToken("board-a");
    expect(parseBoardShareToken(`xxxx.${token.slice(token.indexOf(".") + 1)}`)).toBeNull();
    expect(parseBoardShareToken("nosig")).toBeNull();
    expect(parseBoardShareToken("sig.")).toBeNull();
  });
});
