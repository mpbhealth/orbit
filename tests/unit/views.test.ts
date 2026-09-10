import { describe, expect, it } from "vitest";
import { applyViewToItems, rowColorForItem, statusCountsFromItems, visibleColumnsForView, workloadFromItems } from "@/lib/views/apply";
import { emptyViewConfig, parseViewConfig } from "@/lib/db/views";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn, Profile } from "@/types/database.types";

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
    external_source: null,
    external_id: null,
    metadata: {},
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

describe("workloadFromItems", () => {
  it("counts assigned items, estimates, and overdue work per member", () => {
    const members = [
      {
        id: "user-1",
        full_name: "Ada",
        avatar_url: null,
        is_super_admin: false,
        created_at: "2026-01-01T00:00:00Z",
      },
      {
        id: "user-2",
        full_name: "Ben",
        avatar_url: null,
        is_super_admin: false,
        created_at: "2026-01-01T00:00:00Z",
      },
    ] as Profile[];

    const assigned = [
      { ...item("a", {}), assignee_id: "user-1", estimated_minutes: 30, due_date: "2020-01-01" },
      { ...item("b", {}), assignee_id: "user-1", estimated_minutes: 15, due_date: null },
      { ...item("c", {}), assignee_id: "user-2", estimated_minutes: 10, due_date: null },
    ];

    expect(workloadFromItems(assigned, members)).toEqual([
      expect.objectContaining({
        id: "user-1",
        name: "Ada",
        itemCount: 2,
        estimatedMinutes: 45,
        overdueCount: 1,
      }),
      expect.objectContaining({
        id: "user-2",
        name: "Ben",
        itemCount: 1,
        estimatedMinutes: 10,
        overdueCount: 0,
      }),
    ]);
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

  it("reads column widths, search, and group-by", () => {
    const config = parseViewConfig({
      filters: [],
      sorts: [],
      hiddenColumns: [],
      columnOrder: [],
      columnWidths: { item: 400, "col-status": 200 },
      search: "ada",
      groupByColumnId: "col-status",
      personFilter: "user-1",
    });
    expect(config.columnWidths).toEqual({ item: 400, "col-status": 200 });
    expect(config.search).toBe("ada");
    expect(config.groupByColumnId).toBe("col-status");
    expect(config.personFilter).toBe("user-1");
  });

  it("reads color rules and drops invalid ones", () => {
    const config = parseViewConfig({
      filters: [],
      sorts: [],
      hiddenColumns: [],
      columnOrder: [],
      colorRules: [
        { columnId: "col-status", operator: "equals", value: "done", color: "#10b981" },
        { columnId: "bad", operator: "contains", value: "x", color: "#ef4444" },
      ],
    });
    expect(config.colorRules).toEqual([
      { columnId: "col-status", operator: "equals", value: "done", color: "#10b981" },
    ]);
  });
});

describe("rowColorForItem", () => {
  it("tints a row when status equals a rule", () => {
    expect(
      rowColorForItem(items[1], columns, [
        { columnId: "col-status", operator: "equals", value: "done", color: "#10b981" },
      ])
    ).toBe("#10b981");
  });

  it("tints a row when a number is greater than the rule", () => {
    const numberColumn = {
      id: "col-num",
      board_id: "board-1",
      key: "score",
      name: "Score",
      type: "number",
      config: {},
      position: 2,
      created_at: "2026-01-01T00:00:00Z",
    } as BoardColumn;
    const scored = item("n", {
      "col-num": {
        item_id: "n",
        column_id: "col-num",
        value: { value: 12 },
        updated_at: "",
        updated_by: "user-1",
        version: 1,
      },
    });
    expect(
      rowColorForItem(scored, [numberColumn], [
        { columnId: "col-num", operator: "gt", value: 10, color: "#ef4444" },
      ])
    ).toBe("#ef4444");
  });

  it("returns null when no rule matches", () => {
    expect(
      rowColorForItem(items[0], columns, [
        { columnId: "col-status", operator: "equals", value: "done", color: "#10b981" },
      ])
    ).toBeNull();
  });
});

describe("applyViewToItems search and person", () => {
  it("filters by board search across name and email", () => {
    const result = applyViewToItems(
      items,
      { ...emptyViewConfig(), search: "ada" },
      columns
    );
    expect(result.map((row) => row.id)).toEqual(["a"]);
  });

  it("filters by person assignee", () => {
    const assigned = [{ ...items[0], assignee_id: "user-9" }, items[1]];
    const result = applyViewToItems(
      assigned,
      { ...emptyViewConfig(), personFilter: "user-9" },
      columns
    );
    expect(result.map((row) => row.id)).toEqual(["a"]);
  });
});
