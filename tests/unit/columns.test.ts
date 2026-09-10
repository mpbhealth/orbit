import { describe, expect, it } from "vitest";
import {
  COLUMN_PLATFORM_NEW_TYPES_ENABLED,
  LEGACY_COLUMN_TYPES,
  PLATFORM_COLUMN_TYPES,
  comparableCellValue,
  defaultConfigForType,
  filterOperatorsForType,
  isClearCellValue,
  isColumnType,
  listAddableColumnTypes,
  listColumnTypes,
  parseColumnType,
  validateCellValue,
  validateColumnConfig,
} from "@/lib/columns";

describe("column registry", () => {
  it("includes the legacy eight types and platform types", () => {
    const types = listColumnTypes().map((definition) => definition.type);
    expect(types).toEqual([...LEGACY_COLUMN_TYPES, ...PLATFORM_COLUMN_TYPES]);
    expect(types).toHaveLength(22);
  });

  it("lists new types in the add dialog when the flag is on", () => {
    expect(COLUMN_PLATFORM_NEW_TYPES_ENABLED).toBe(true);
    const addable = listAddableColumnTypes().map((definition) => definition.type);
    expect(addable).toContain("email");
    expect(addable).toContain("timeline");
    expect(addable).toContain("text");
  });

  it("exposes filter operators per type", () => {
    expect(filterOperatorsForType("email")).toContain("contains");
    expect(filterOperatorsForType("dropdown")).toContain("equals");
    expect(filterOperatorsForType("rating")).toContain("gte");
    expect(filterOperatorsForType("file")).toContain("isEmpty");
    expect(filterOperatorsForType("timeline")).toContain("lte");
  });
});

describe("validateCellValue", () => {
  it("accepts a valid email and rejects an invalid one", () => {
    expect(validateCellValue("email", { value: "ada@aryx.pro" })).toEqual({
      ok: true,
      value: { value: "ada@aryx.pro" },
    });
    expect(validateCellValue("email", { value: "not-an-email" }).ok).toBe(false);
  });

  it("accepts a valid phone and rejects a short one", () => {
    expect(validateCellValue("phone", { value: "+1 (555) 123-4567" }).ok).toBe(true);
    expect(validateCellValue("phone", { value: "123" }).ok).toBe(false);
  });

  it("enforces rating bounds", () => {
    expect(validateCellValue("rating", { value: 3 }, { max: 5 })).toEqual({
      ok: true,
      value: { value: 3 },
    });
    expect(validateCellValue("rating", { value: 8 }, { max: 5 }).ok).toBe(false);
    expect(validateCellValue("rating", { value: 0 }, { max: 5 }).ok).toBe(false);
  });

  it("requires timeline start on or before end", () => {
    expect(
      validateCellValue("timeline", { start: "2026-01-01", end: "2026-01-10" })
    ).toEqual({
      ok: true,
      value: { start: "2026-01-01", end: "2026-01-10" },
    });
    expect(
      validateCellValue("timeline", { start: "2026-02-01", end: "2026-01-01" }).ok
    ).toBe(false);
  });

  it("treats empty cells as a clear", () => {
    expect(isClearCellValue("email", { value: "" })).toBe(true);
    expect(validateCellValue("email", { value: "" })).toEqual({ ok: true, value: {} });
    expect(validateCellValue("file", { files: [] })).toEqual({ ok: true, value: {} });
    expect(validateCellValue("text", null)).toEqual({ ok: true, value: {} });
  });

  it("rejects file rows without an http URL", () => {
    expect(
      validateCellValue("file", { files: [{ name: "spec", url: "not-a-url" }] }).ok
    ).toBe(false);
    expect(
      validateCellValue("file", {
        files: [{ name: "spec", url: "https://example.com/spec.pdf" }],
      }).ok
    ).toBe(true);
  });
});

describe("validateColumnConfig", () => {
  it("requires options for dropdown columns", () => {
    expect(validateColumnConfig("dropdown", { options: [] }).ok).toBe(false);
    expect(validateColumnConfig("dropdown", defaultConfigForType("dropdown")).ok).toBe(true);
  });

  it("rejects an out-of-range rating max", () => {
    expect(validateColumnConfig("rating", { max: 20 }).ok).toBe(false);
    expect(validateColumnConfig("rating", { max: 5 })).toMatchObject({
      ok: true,
      value: { max: 5 },
    });
  });

  it("accepts a live formula and rejects unknown functions", () => {
    expect(validateColumnConfig("formula", { expression: "{Score} * 2" })).toMatchObject({
      ok: true,
      value: { expression: "{Score} * 2" },
    });
    expect(validateColumnConfig("formula", { expression: "MAGIC(1)" }).ok).toBe(false);
  });
});

describe("comparableCellValue", () => {
  it("flattens cells for filter and sort", () => {
    expect(comparableCellValue("email", { value: "ada@aryx.pro" })).toBe("ada@aryx.pro");
    expect(comparableCellValue("rating", { value: 4 })).toBe(4);
    expect(comparableCellValue("timeline", { start: "2026-03-01", end: "2026-03-08" })).toBe(
      "2026-03-01"
    );
    expect(
      comparableCellValue("file", { files: [{ name: "Brief", url: "https://x.test/a" }] })
    ).toBe("Brief");
    expect(comparableCellValue("dropdown", { optionId: "option_2" })).toBe("option_2");
    expect(comparableCellValue("email", { value: "" })).toBeNull();
  });
});

describe("parseColumnType", () => {
  it("accepts known types and rejects unknown ones", () => {
    expect(isColumnType("status")).toBe(true);
    expect(parseColumnType("email")).toEqual({ ok: true, value: "email" });
    expect(parseColumnType("deal")).toEqual({ ok: false, error: "Unknown column type" });
  });
});
