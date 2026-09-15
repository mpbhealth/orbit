import { describe, expect, it } from "vitest";
import {
  CHECKBOX_COLUMN_WIDTH,
  clampColumnWidth,
  defaultColumnWidth,
  pinnedColumnOffsets,
  resolveColumnWidth,
  splitPinnedColumns,
  tableGridMinWidth,
} from "@/lib/views/column-widths";
import { BOARD_GROUP_RAIL, BOARD_ROW_HEIGHT, footerColumnLeft } from "@/lib/views/board-density";
import { ITEM_WIDTH_KEY } from "@/lib/views/config";

describe("column widths", () => {
  it("keeps defaults roomier than Monday", () => {
    expect(defaultColumnWidth(ITEM_WIDTH_KEY)).toBe(360);
    expect(defaultColumnWidth("status")).toBe(200);
    expect(defaultColumnWidth("text")).toBe(220);
  });

  it("cannot squeeze below the Monday-plus minimums", () => {
    expect(clampColumnWidth(80, "status")).toBe(140);
    expect(clampColumnWidth(80, ITEM_WIDTH_KEY)).toBe(220);
    expect(clampColumnWidth(80, "text")).toBe(160);
  });

  it("resolves stored widths", () => {
    expect(resolveColumnWidth("col-1", "status", { "col-1": 240 })).toBe(240);
  });

  it("keeps header and body on the same min width", () => {
    expect(tableGridMinWidth(360, [200, 200], true)).toBe(
      CHECKBOX_COLUMN_WIDTH + 360 + 400 + CHECKBOX_COLUMN_WIDTH
    );
  });

  it("stacks pinned columns after the frozen item name", () => {
    const columns = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const { pinned, rest } = splitPinnedColumns(columns, ["c"]);
    expect(pinned.map((column) => column.id)).toEqual(["c"]);
    expect(rest.map((column) => column.id)).toEqual(["a", "b"]);
    expect(pinnedColumnOffsets(pinned, { c: 200 }, 360).c).toBe(48 + 360);
  });

  it("uses monday row height and aligns footer batteries to column left edges", () => {
    expect(BOARD_ROW_HEIGHT).toBe(36);
    expect(BOARD_GROUP_RAIL).toBe(6);
    expect(footerColumnLeft(360, [])).toBe(CHECKBOX_COLUMN_WIDTH + 360);
    expect(footerColumnLeft(360, [200, 180])).toBe(CHECKBOX_COLUMN_WIDTH + 360 + 380);
  });
});
