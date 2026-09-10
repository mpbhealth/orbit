import { describe, expect, it } from "vitest";
import {
  clampColumnWidth,
  defaultColumnWidth,
  pinnedColumnOffsets,
  resolveColumnWidth,
  splitPinnedColumns,
} from "@/lib/views/column-widths";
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

  it("stacks pinned columns after the frozen item name", () => {
    const columns = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const { pinned, rest } = splitPinnedColumns(columns, ["c"]);
    expect(pinned.map((column) => column.id)).toEqual(["c"]);
    expect(rest.map((column) => column.id)).toEqual(["a", "b"]);
    expect(pinnedColumnOffsets(pinned, { c: 200 }, 360).c).toBe(48 + 360);
  });
});
