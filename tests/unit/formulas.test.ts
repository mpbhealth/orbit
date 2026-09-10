import { describe, expect, it } from "vitest";
import { displayValue, evaluateFormula, parseFormula } from "@/lib/formulas/evaluate";
import { evaluateItemFormula, formulaDisplayForItem } from "@/lib/formulas/item";
import type { BoardColumn } from "@/types/database.types";
import type { ItemWithCells } from "@/types/app.types";

describe("parseFormula", () => {
  it("rejects unclosed strings and unknown functions", () => {
    expect(parseFormula('"oops').ok).toBe(false);
    expect(parseFormula("MAGIC(1)").ok).toBe(false);
  });

  it("accepts a column reference expression", () => {
    expect(parseFormula('IF({Status} = "Done", {Number} * 2, 0)').ok).toBe(true);
  });
});

describe("evaluateFormula", () => {
  it("does arithmetic, concat, and IF", () => {
    expect(evaluateFormula("1 + 2 * 3", {})).toEqual({ ok: true, value: 7 });
    expect(evaluateFormula('{Name} & " / " & {Status}', { name: "Launch", status: "Done" })).toEqual({
      ok: true,
      value: "Launch / Done",
    });
    expect(evaluateFormula('IF({Score} > 10, "High", "Low")', { score: 12 })).toEqual({
      ok: true,
      value: "High",
    });
  });

  it("computes DAYS between two dates", () => {
    expect(evaluateFormula('DAYS("2026-01-10", "2026-01-01")', {})).toEqual({
      ok: true,
      value: 9,
    });
  });

  it("treats missing refs as empty", () => {
    expect(evaluateFormula("IS_EMPTY({Missing})", {})).toEqual({ ok: true, value: true });
  });
});

describe("evaluateItemFormula", () => {
  const columns = [
    {
      id: "col-status",
      board_id: "board-1",
      key: "status",
      name: "Status",
      type: "status",
      config: { options: [{ id: "done", label: "Done", color: "#10b981" }] },
      position: 0,
      created_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "col-num",
      board_id: "board-1",
      key: "score",
      name: "Score",
      type: "number",
      config: {},
      position: 1,
      created_at: "2026-01-01T00:00:00Z",
    },
    {
      id: "col-formula",
      board_id: "board-1",
      key: "formula",
      name: "Rollup",
      type: "formula",
      config: { expression: 'IF({Status} = "Done", {Score} * 2, {Score})' },
      position: 2,
      created_at: "2026-01-01T00:00:00Z",
    },
  ] as BoardColumn[];

  const item = {
    id: "a",
    name: "Launch",
    due_date: "2026-01-10",
    start_date: null,
    assignee_id: null,
    cells: {
      "col-status": { value: { optionId: "done" } },
      "col-num": { value: { value: 4 } },
    },
  } as unknown as ItemWithCells;

  it("computes from sibling columns and item fields", () => {
    expect(evaluateItemFormula(item, columns[2], columns)).toBe(8);
    expect(formulaDisplayForItem(item, columns[2], columns)).toBe("8");
  });

  it("falls back to the imported snapshot when there is no expression", () => {
    const snapshot = {
      ...columns[2],
      config: {},
    } as BoardColumn;
    const withSnapshot = {
      ...item,
      cells: {
        ...item.cells,
        "col-formula": { value: { value: "imported" } },
      },
    };
    expect(evaluateItemFormula(withSnapshot, snapshot, columns)).toBe("imported");
  });
});

describe("displayValue", () => {
  it("renders numbers without trailing noise", () => {
    expect(displayValue(2)).toBe("2");
    expect(displayValue(1.5)).toBe("1.5");
  });
});
