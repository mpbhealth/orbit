import { describe, expect, it } from "vitest";
import { canGroupByColumn, groupItemsForView, statusMixForItems } from "@/lib/views/group-by";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, BoardGroup, Profile } from "@/types/database.types";

const columns = [
  {
    id: "col-status",
    board_id: "board-1",
    key: "status",
    name: "Status",
    type: "status",
    config: {
      options: [
        { id: "todo", label: "To Do", color: "#6b7280" },
        { id: "done", label: "Done", color: "#10b981" },
      ],
    },
    position: 0,
    created_at: "2026-01-01T00:00:00Z",
  },
] as BoardColumn[];

const storedGroups = [
  {
    id: "group-1",
    board_id: "board-1",
    name: "Todo",
    color: "#3b82f6",
    position: 0,
    created_at: "2026-01-01T00:00:00Z",
    deleted_at: null,
  },
] as BoardGroup[];

function item(id: string, groupId: string, optionId?: string): ItemWithCells {
  return {
    id,
    board_id: "board-1",
    group_id: groupId,
    name: id,
    position: 0,
    assignee_id: null,
    due_date: null,
    start_date: null,
    parent_id: null,
    estimated_minutes: null,
    created_by: "user-1",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    deleted_at: null,
    version: 1,
    external_source: null,
    external_id: null,
    metadata: {},
    cells: optionId
      ? {
          "col-status": {
            item_id: id,
            column_id: "col-status",
            value: { optionId },
            updated_at: "",
            updated_by: "user-1",
            version: 1,
          },
        }
      : {},
  };
}

describe("groupItemsForView", () => {
  it("uses stored groups when group-by is empty", () => {
    const items = [item("a", "group-1", "todo")];
    const groups = groupItemsForView(items, storedGroups, columns, [], null);
    expect(groups).toHaveLength(1);
    expect(groups[0].sourceGroupId).toBe("group-1");
    expect(groups[0].items.map((row) => row.id)).toEqual(["a"]);
  });

  it("buckets by status when grouping dynamically", () => {
    const items = [item("a", "group-1", "todo"), item("b", "group-1", "done")];
    const groups = groupItemsForView(items, storedGroups, columns, [] as Profile[], "col-status");
    expect(groups.find((group) => group.name === "To Do")?.items.map((row) => row.id)).toEqual(["a"]);
    expect(groups.find((group) => group.name === "Done")?.items.map((row) => row.id)).toEqual(["b"]);
  });
});

describe("statusMixForItems", () => {
  it("counts status options for a footer", () => {
    const mix = statusMixForItems(
      [item("a", "group-1", "todo"), item("b", "group-1", "todo"), item("c", "group-1", "done")],
      columns
    );
    expect(mix.find((entry) => entry.label === "To Do")?.count).toBe(2);
    expect(mix.find((entry) => entry.label === "Done")?.count).toBe(1);
  });
});

describe("canGroupByColumn", () => {
  it("allows status person date and dropdown", () => {
    expect(canGroupByColumn(columns[0])).toBe(true);
  });
});
