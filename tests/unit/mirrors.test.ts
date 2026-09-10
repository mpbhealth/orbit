import { describe, expect, it } from "vitest";
import {
  connectTarget,
  mirrorConfig,
  mirrorDisplay,
  resolveMirrorValue,
} from "@/lib/mirrors/resolve";
import { validateCellValue } from "@/lib/columns";
import type { BoardColumn } from "@/types/database.types";

function column(partial: Partial<BoardColumn> & Pick<BoardColumn, "id" | "type">): BoardColumn {
  return {
    board_id: "board-1",
    key: partial.id,
    name: partial.name || partial.id,
    position: 0,
    config: {},
    created_at: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("connect + mirror resolve", () => {
  it("reads a connect target and ignores incomplete values", () => {
    expect(
      connectTarget({ boardId: "11111111-1111-1111-1111-111111111111", itemId: "22222222-2222-2222-2222-222222222222" })
    ).toEqual({
      boardId: "11111111-1111-1111-1111-111111111111",
      itemId: "22222222-2222-2222-2222-222222222222",
    });
    expect(connectTarget({ boardId: "board-1" })).toBeNull();
  });

  it("resolves a live mirror from the connected item", () => {
    const connectId = "33333333-3333-3333-3333-333333333333";
    const remoteId = "44444444-4444-4444-4444-444444444444";
    const mirror = column({
      id: "55555555-5555-5555-5555-555555555555",
      type: "mirror",
      config: { connectColumnId: connectId, remoteColumnId: remoteId },
    });
    const value = resolveMirrorValue(
      {
        [connectId]: {
          value: {
            boardId: "66666666-6666-6666-6666-666666666666",
            itemId: "77777777-7777-7777-7777-777777777777",
          },
        },
      },
      mirror,
      { [remoteId]: { value: { value: "In progress" } } },
      [column({ id: remoteId, type: "text", name: "Status text" })]
    );
    expect(value).toBe("In progress");
  });

  it("uses status labels for mirrored option cells", () => {
    expect(mirrorDisplay("status", { optionId: "opt_1", label: "Done" })).toBe("Done");
    expect(mirrorConfig({ connectColumnId: "a", remoteColumnId: "b" })).toEqual({
      connectColumnId: "a",
      remoteColumnId: "b",
    });
  });

  it("validates connect and doc cells", () => {
    expect(
      validateCellValue("connect", {
        boardId: "11111111-1111-1111-1111-111111111111",
        itemId: "22222222-2222-2222-2222-222222222222",
        name: "Launch",
      })
    ).toEqual({
      ok: true,
      value: {
        boardId: "11111111-1111-1111-1111-111111111111",
        itemId: "22222222-2222-2222-2222-222222222222",
        name: "Launch",
      },
    });
    expect(
      validateCellValue("doc", {
        docId: "88888888-8888-8888-8888-888888888888",
        title: "Brief",
      })
    ).toEqual({
      ok: true,
      value: { docId: "88888888-8888-8888-8888-888888888888", title: "Brief" },
    });
    expect(validateCellValue("connect", { boardId: "nope", itemId: "nope" }).ok).toBe(false);
  });
});
