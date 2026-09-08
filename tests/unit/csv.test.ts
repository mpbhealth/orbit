import { describe, expect, it } from "vitest";
import {
  csvRecords,
  csvTextToCellJson,
  exportBoardCsv,
  parseCsv,
  parseFlexibleDate,
  prepareImportRows,
  serializeCsv,
  suggestMappings,
} from "@/lib/csv";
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

const groups = [
  { id: "group-1", board_id: "board-1", name: "To Do", position: 0, color: null, created_at: "", deleted_at: null },
  { id: "group-2", board_id: "board-1", name: "Done", position: 1, color: null, created_at: "", deleted_at: null },
] as BoardGroup[];

const members = [
  {
    id: "11111111-1111-1111-1111-111111111111",
    full_name: "Ada Lovelace",
    avatar_url: null,
    is_super_admin: false,
    created_at: "",
  },
] as Profile[];

function item(id: string, name: string, groupId: string, cells: ItemWithCells["cells"]): ItemWithCells {
  return {
    id,
    board_id: "board-1",
    group_id: groupId,
    name,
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

describe("rfc4180", () => {
  it("round-trips quotes, commas, and newlines", () => {
    const csv = serializeCsv([
      ["Name", "Notes"],
      ["Ada", 'Said "hello", then left'],
      ["Grace", "Line 1\nLine 2"],
    ]);
    expect(parseCsv(csv)).toEqual([
      ["Name", "Notes"],
      ["Ada", 'Said "hello", then left'],
      ["Grace", "Line 1\nLine 2"],
    ]);
  });

  it("reads a header plus rows", () => {
    const { headers, rows } = csvRecords("Name,Email\nAda,ada@aryx.pro\n");
    expect(headers).toEqual(["Name", "Email"]);
    expect(rows).toEqual([["Ada", "ada@aryx.pro"]]);
  });
});

describe("cell mapping", () => {
  it("exports status labels and imports them back to option ids", () => {
    expect(
      csvTextToCellJson("status", "To Do", columns[0].config as Record<string, unknown>).ok
    ).toBe(true);
    expect(csvTextToCellJson("status", "To Do", columns[0].config as Record<string, unknown>)).toEqual({
      ok: true,
      value: { optionId: "todo" },
    });
  });

  it("parses timeline ranges without splitting ISO dates", () => {
    expect(
      csvTextToCellJson("timeline", "2026-01-01 / 2026-01-10", {})
    ).toEqual({
      ok: true,
      value: { start: "2026-01-01", end: "2026-01-10" },
    });
  });

  it("parses US dates and person names", () => {
    expect(parseFlexibleDate("3/2/2026")).toBe("2026-03-02");
    expect(csvTextToCellJson("person", "Ada Lovelace", {}, members)).toEqual({
      ok: true,
      value: { userId: "11111111-1111-1111-1111-111111111111" },
    });
  });

  it("rejects file values that are not http URLs", () => {
    expect(csvTextToCellJson("file", "spec.pdf", {}).ok).toBe(false);
    expect(
      csvTextToCellJson("file", "spec|https://example.com/spec.pdf", {}).ok
    ).toBe(true);
  });
});

describe("board csv", () => {
  it("exports visible items with group and column labels", () => {
    const csv = exportBoardCsv({
      items: [
        item("a", "Write brief", "group-1", {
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
      ],
      columns,
      groups,
      members,
    });
    expect(csv).toContain("Name,Group,Status,Email");
    expect(csv).toContain("Write brief,To Do,To Do,ada@aryx.pro");
  });

  it("suggests mappings and prepares import rows", () => {
    const csv = "Name,Group,Status,Email\nKickoff,Done,Done,ada@aryx.pro\n,To Do,To Do,bad\n";
    const mappings = suggestMappings(["Name", "Group", "Status", "Email"], columns);
    expect(mappings.map((mapping) => mapping.kind)).toEqual(["name", "group", "column", "column"]);

    const prepared = prepareImportRows({
      csvText: csv,
      mappings,
      columns,
      groups,
      members,
      fallbackGroupId: "group-1",
    });

    expect(prepared.rows).toHaveLength(1);
    expect(prepared.rows[0]).toMatchObject({
      name: "Kickoff",
      groupId: "group-2",
    });
    expect(prepared.rows[0].cells).toEqual(
      expect.arrayContaining([
        { columnId: "col-status", value: { optionId: "done" } },
        { columnId: "col-email", value: { value: "ada@aryx.pro" } },
      ])
    );
    expect(prepared.errors.some((error) => error.message === "Name is required")).toBe(true);
  });

  it("uses the fallback group when the row group is unknown", () => {
    const prepared = prepareImportRows({
      csvText: "Name,Group\nBrief,Does Not Exist\n",
      mappings: [
        { header: "Name", kind: "name" },
        { header: "Group", kind: "group" },
      ],
      columns,
      groups,
      members,
      fallbackGroupId: "group-1",
    });

    expect(prepared.rows).toEqual([{ name: "Brief", groupId: "group-1", cells: [] }]);
    expect(prepared.errors[0]?.message).toMatch(/Unknown group/);
  });
});
