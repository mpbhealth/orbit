import { describe, expect, it } from "vitest";
import { applyViewToItems, statusCountsFromItems, visibleColumnsForView } from "@/lib/views/apply";
import { emptyViewConfig, parseViewConfig } from "@/lib/db/views";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn } from "@/types/database.types";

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
  {
    id: "col-email",
    board_id: "board-1",
    key: "email",
    name: "Email",
    type: "email",
    config: {},
    position: 1,
    created_at: "2026-01-01T00:00:00Z",
  },
] as BoardColumn[];

function item(
  id: string,
  cells: ItemWithCells["cells"]
): ItemWithCells {
  return {
    id,
    board_id: "board-1",
    group_id: "group-1",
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
    cells,
  };
}

const items: ItemWithCells[] = [
  item("a", {
    "col-status": {
      item_id: "a",
      column_id: "col-status",
      value: { optionId: "todo" },
      updated_at: "",
      updated_by: "user-1",
      version: 1,
    },
    "col-email": {
      item_id: "a",
      column_id: "col-email",
      value: { value: "ada@aryx.pro" },
      updated_at: "",
      updated_by: "user-1",
      version: 1,
    },
  }),
  item("b", {
    "col-status": {
      item_id: "b",
      column_id: "col-status",
      value: { optionId: "done" },
      updated_at: "",
      updated_by: "user-1",
      version: 1,
    },
  }),
];

describe("applyViewToItems", () => {
  it("filters status by option id, not the label", () => {
    const result = applyViewToItems(
      items,
      {
        ...emptyViewConfig(),
        filters: [
          {
            operator: "AND",
            conditions: [{ columnId: "col-status", operator: "equals", value: "todo" }],
          },
        ],
      },
      columns
    );
    expect(result.map((row) => row.id)).toEqual(["a"]);
  });

  it("treats checkbox string and boolean filter values as equal", () => {
    const checkboxColumn = {
      id: "col-check",
      board_id: "board-1",
      key: "done",
      name: "Done",
      type: "checkbox",
      config: {},
      position: 2,
      created_at: "2026-01-01T00:00:00Z",
    } as BoardColumn;
    const checked = item("c", {
      "col-check": {
        item_id: "c",
        column_id: "col-check",
        value: { checked: true },
        updated_at: "",
        updated_by: "user-1",
        version: 1,
      },
    });
    const result = applyViewToItems(
      [checked],
      {
        ...emptyViewConfig(),
        filters: [
          {
            operator: "AND",
            conditions: [{ columnId: "col-check", operator: "equals", value: "true" }],
          },
        ],
      },
      [checkboxColumn]
    );
    expect(result.map((row) => row.id)).toEqual(["c"]);
  });

  it("filters by comparable email values", () => {
    const result = applyViewToItems(
      items,
      {
        ...emptyViewConfig(),
        filters: [
          {
            operator: "AND",
            conditions: [{ columnId: "col-email", operator: "contains", value: "ada" }],
          },
        ],
      },
      columns
    );
    expect(result.map((row) => row.id)).toEqual(["a"]);
  });

  it("sorts by status option id", () => {
    const result = applyViewToItems(
      items,
      {
        ...emptyViewConfig(),
        sorts: [{ columnId: "col-status", direction: "asc" }],
      },
      columns
    );
    expect(result.map((row) => row.id)).toEqual(["b", "a"]);
  });
});

describe("visibleColumnsForView", () => {
  it("hides and reorders columns", () => {
    const visible = visibleColumnsForView(columns, {
      ...emptyViewConfig(),
      hiddenColumns: ["col-email"],
      columnOrder: ["col-status"],
    });
    expect(visible.map((column) => column.id)).toEqual(["col-status"]);
  });
});

describe("statusCountsFromItems", () => {
  it("reconciles to filtered item counts", () => {
    const counts = statusCountsFromItems(items, columns);
    expect(counts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ status: "To Do", count: 1 }),
        expect.objectContaining({ status: "Done", count: 1 }),
      ])
    );
  });
});

describe("parseViewConfig", () => {
  it("reads an optional display surface", () => {
    const config = parseViewConfig({
      filters: [],
      sorts: [],
      hiddenColumns: [],
      columnOrder: [],
      display: "chart",
    });
    expect(config.display).toBe("chart");
  });
});
