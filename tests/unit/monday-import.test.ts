import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import {
  asIsoDate,
  buildMondayColumn,
  buildMondayPreview,
  commentBodyForImport,
  kernelDatesFromColumn,
  mapMondayType,
  matchPerson,
  mondayAssetUrl,
  mondayFileDownloadUrls,
  parseMondayCsv,
  parseMondayDumpFromFile,
  parseMondayTable,
} from "@/lib/import/monday";
import { isCompletedStatus, statusTextFromCell, validateCellValue } from "@/lib/columns";
import { pickAssigneeColumn, kernelPatchFromCell } from "@/lib/items/kernel-sync";
import type { Profile } from "@/types/database.types";

const ada: Profile = {
  id: "11111111-1111-1111-1111-111111111111",
  full_name: "Ada Lovelace",
  avatar_url: null,
  is_super_admin: false,
  created_at: "2026-01-01T00:00:00Z",
};

describe("Monday type mapper", () => {
  it("maps Monday types onto honest Orbit receivers", () => {
    expect(mapMondayType("color")).toBe("status");
    expect(mapMondayType("people")).toBe("person");
    expect(mapMondayType("board_relation")).toBe("dependency");
    expect(mapMondayType("time_tracking")).toBe("time_tracking");
    expect(mapMondayType("auto_number")).toBe("formula");
    expect(mapMondayType("country")).toBe("location");
    expect(mapMondayType("weird_column", "Notes")).toBe("text");
  });

  it("builds a receiver for every mapped column", () => {
    const column = buildMondayColumn({
      externalId: "status",
      name: "Status",
      mondayType: "color",
      samples: ["Working on it", "Done"],
    });
    expect(column.orbitType).toBe("status");
    expect(column.receiver.label).toMatch(/Status cell/);
    expect(column.config.options).toEqual(
      expect.arrayContaining([expect.objectContaining({ label: "Working on it" })])
    );
  });

  it("reads Monday status labels when they are objects, not strings", () => {
    const column = buildMondayColumn({
      externalId: "status",
      name: "Status",
      mondayType: "color",
      samples: [
        { name: "Working on it", color: "#fdab3d" },
        { label: "Done" },
        "Stuck",
      ],
    });
    expect(column.config.options).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: "Working on it" }),
        expect.objectContaining({ label: "Done" }),
        expect.objectContaining({ label: "Stuck" }),
      ])
    );
  });
});

describe("Monday dump parser", () => {
  it("parses the Playwright fixture including updates and files", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const bytes = readFileSync(resolve(process.cwd(), "tests/fixtures/monday-board.csv"));
    const dump = await parseMondayDumpFromFile({
      name: "monday-board.csv",
      bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    });
    const kickoff = dump.boards[0].items.find((item) => item.name === "Kickoff");
    expect(kickoff?.updates[0]?.body).toMatch(/Ready for review/i);
    expect(kickoff?.files[0]?.name).toMatch(/brief/i);
    expect(kickoff?.timeEntries[0]?.minutes).toBe(90);
  });

  it("parses a Monday-style CSV into the IR", () => {
    const board = parseMondayCsv(
      [
        "Name,Group,Status,Person,Date,Files,Dependencies,Time tracking",
        "Kickoff,To Do,Working on it,Ada Lovelace,2026-09-15,brief.pdf|https://example.com/brief.pdf,Design pass,90",
        "Design pass,To Do,Stuck,Ada Lovelace,2026-09-20,,,60",
      ].join("\n"),
      "Launch"
    );

    expect(board.name).toBe("Launch");
    expect(board.groups.map((group) => group.name)).toContain("To Do");
    expect(board.items).toHaveLength(2);
    expect(board.items[0].name).toBe("Kickoff");
    expect(board.items[0].files[0]).toMatchObject({
      name: "brief.pdf",
      url: "https://example.com/brief.pdf",
    });
    expect(board.items[0].timeEntries[0]?.minutes).toBe(90);
    expect(board.items[0].dependencies.length).toBeGreaterThan(0);

    const preview = buildMondayPreview({ boards: [board] });
    expect(preview.receivers.every((row) => !row.blocked)).toBe(true);
    expect(preview.stats.items).toBe(2);

    const again = parseMondayCsv(
      [
        "Name,Group,Status,Person,Date,Files,Dependencies,Time tracking",
        "Kickoff,To Do,Working on it,Ada Lovelace,2026-09-15,brief.pdf|https://example.com/brief.pdf,Design pass,90",
        "Design pass,To Do,Stuck,Ada Lovelace,2026-09-20,,,60",
      ].join("\n"),
      "Launch"
    );
    expect(again.items.map((item) => item.externalId)).toEqual(
      board.items.map((item) => item.externalId)
    );
  });

  it("treats group header rows as groups, not items", () => {
    const board = parseMondayTable(
      [
        ["Name", "Group", "Status"],
        ["", "In Progress", ""],
        ["Write copy", "In Progress", "Done"],
      ],
      "Content"
    );
    expect(board.items.map((item) => item.name)).toEqual(["Write copy"]);
    expect(board.groups.some((group) => group.name === "In Progress")).toBe(true);
  });

  it("skips Monday type-annotation rows and never treats Date as a due date", () => {
    const board = parseMondayCsv(
      [
        "Name,Group,Status,Person,Date",
        "Name,,Status,People,Date",
        "Kickoff,To Do,Working on it,Ada Lovelace,2026-09-15",
      ].join("\n"),
      "Launch"
    );

    expect(board.items.map((item) => item.name)).toEqual(["Kickoff"]);
    expect(board.items[0].dueDate).toBe("2026-09-15");
    expect(asIsoDate("Date")).toBeUndefined();
    expect(asIsoDate("3/2/2026")).toBe("2026-03-02");
    expect(
      kernelDatesFromColumn(
        buildMondayColumn({ externalId: "date", name: "Date", mondayType: "date" }),
        "Date",
        { value: "Date" }
      )
    ).toEqual({});
  });

  it("does not copy invalid date labels onto the item kernel", () => {
    const board = parseMondayCsv("Name,Date\nGhost item,Date\n", "Dates");
    expect(board.items).toHaveLength(1);
    expect(board.items[0].name).toBe("Ghost item");
    expect(board.items[0].dueDate).toBeUndefined();
  });

  it("parses Excel and zip dumps", async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Campaign");
    sheet.addRow(["Name", "Group", "Status"]);
    sheet.addRow(["Kickoff", "To Do", "Done"]);
    const xlsx = await workbook.xlsx.writeBuffer();
    const fromExcel = await parseMondayDumpFromFile({
      name: "campaign.xlsx",
      bytes: xlsx as ArrayBuffer,
    });
    expect(fromExcel.boards[0].items[0].name).toBe("Kickoff");

    const zip = new JSZip();
    zip.file("second.csv", "Name,Group\nZip item,Backlog\n");
    const zipped = await zip.generateAsync({ type: "arraybuffer" });
    const fromZip = await parseMondayDumpFromFile({ name: "boards.zip", bytes: zipped });
    expect(fromZip.boards.some((board) => board.items.some((item) => item.name === "Zip item"))).toBe(
      true
    );
  });
});

describe("people and comments", () => {
  it("matches workspace members by name or email", () => {
    const emails = new Map([[ada.id, "ada@aryx.pro"]]);
    expect(matchPerson("Ada Lovelace", [ada], emails)?.id).toBe(ada.id);
    expect(matchPerson("ada@aryx.pro", [ada], emails)?.id).toBe(ada.id);
    expect(matchPerson("Nobody", [ada], emails)).toBeUndefined();
  });

  it("resolves Monday asset downloads before public URLs", () => {
    expect(mondayAssetUrl("123")).toBe("https://api.monday.com/v2/file/123");
    expect(
      mondayFileDownloadUrls({
        name: "brief.pdf",
        url: "https://example.com/brief.pdf",
        assetId: "123",
      })
    ).toEqual(["https://api.monday.com/v2/file/123", "https://example.com/brief.pdf"]);
  });

  it("prefixes imported comments when the author is not an Orbit member", () => {
    expect(commentBodyForImport("Ship it", "Dana", null)).toBe(
      "Imported from Monday — Dana: Ship it"
    );
    expect(commentBodyForImport("Ship it", "Ada Lovelace", ada)).toBe("Ship it");
  });
});

describe("status and kernel receivers", () => {
  it("reads status from optionId plus column labels", () => {
    const config = { options: [{ id: "opt_done", label: "Done", color: "#10b981" }] };
    expect(statusTextFromCell({ optionId: "opt_done" }, config)).toContain("done");
    expect(isCompletedStatus({ optionId: "opt_done" }, config)).toBe(true);
    expect(isCompletedStatus("Working on it", config)).toBe(false);
  });

  it("dual-writes person and date cells onto the item kernel", () => {
    const person = { id: "p1", type: "person", key: "person", name: "Owner" };
    const due = { id: "d1", type: "date", key: "date", name: "Due date" };
    expect(pickAssigneeColumn([person])?.id).toBe("p1");
    expect(kernelPatchFromCell(person, { userId: ada.id })).toEqual({ assignee_id: ada.id });
    expect(kernelPatchFromCell(due, { value: "2026-09-15" })).toEqual({ due_date: "2026-09-15" });
  });

  it("accepts imported hour, location, and formula snapshots", () => {
    expect(validateCellValue("hour", { value: "09:30" })).toEqual({
      ok: true,
      value: { value: "09:30" },
    });
    expect(validateCellValue("location", { text: "Austin, TX" }).ok).toBe(true);
    expect(validateCellValue("formula", { value: "12" })).toEqual({
      ok: true,
      value: { value: "12" },
    });
  });
});
