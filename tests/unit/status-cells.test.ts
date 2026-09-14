import { describe, expect, it } from "vitest";
import {
  isApprovalNeededStatus,
  statusLabelFromCells,
  statusTextFromCell,
} from "@/lib/columns";

describe("status cells", () => {
  it("reads pending approval from a status cell, not a column_values blob", () => {
    const config = {
      options: [{ id: "opt_1", label: "Pending approval" }],
    };
    expect(isApprovalNeededStatus({ optionId: "opt_1" }, config)).toBe(true);
    expect(isApprovalNeededStatus("pending_approval")).toBe(true);
    expect(isApprovalNeededStatus({ optionId: "opt_2", label: "Done" }, config)).toBe(false);
    expect(
      statusLabelFromCells([
        {
          value: { optionId: "opt_1" },
          board_columns: { key: "status", type: "status", config },
        },
      ])
    ).toContain("pending approval");
    expect(statusTextFromCell("done")).toBe("done");
  });
});
