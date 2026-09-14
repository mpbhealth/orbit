import { describe, expect, it } from "vitest";
import { isPendingStatusText, isWorkflowStatusColumn, itemIsCompleted } from "@/lib/columns";
import {
  classifyStationItem,
  stationQueueCounts,
  uniqueQueueRows,
} from "@/lib/station/queues";

describe("station queues", () => {
  it("ignores priority and department columns when deciding done vs pending", () => {
    expect(isWorkflowStatusColumn({ key: "status", name: "Priority", type: "status" })).toBe(false);
    expect(isWorkflowStatusColumn({ key: "status", name: "Status", type: "status" })).toBe(true);
    expect(
      itemIsCompleted([
        { value: { optionId: "high" }, board_columns: { key: "status", name: "Priority", type: "status" } },
        { value: { optionId: "done" }, board_columns: { key: "status", name: "Status", type: "status" } },
      ])
    ).toBe(true);
    expect(
      classifyStationItem({
        assignee_id: null,
        due_date: "2020-01-01",
        item_cells: [
          { value: { optionId: "done" }, board_columns: { key: "status", name: "Status", type: "status" } },
        ],
      })
    ).toEqual({ completed: true, unassigned: false, overdue: false, pending: false });
  });

  it("treats Monday working-on-it as pending and does not double-count All", () => {
    expect(isPendingStatusText({ optionId: "working-on-it" })).toBe(true);
    expect(isPendingStatusText({ optionId: "in-progress" })).toBe(true);
    expect(isPendingStatusText({ optionId: "done" })).toBe(false);

    const classified = classifyStationItem({
      assignee_id: null,
      due_date: "2020-01-01",
      item_cells: [
        {
          value: { optionId: "working-on-it" },
          board_columns: { key: "status", name: "Status", type: "status" },
        },
      ],
    });
    expect(classified).toEqual({
      completed: false,
      unassigned: true,
      overdue: true,
      pending: true,
    });

    const counts = stationQueueCounts({
      unassigned: [{ id: "u-1", kind: "unassigned", title: "A", subtitle: "", href: "", itemId: "1", claimable: true }],
      overdue: [{ id: "o-1", kind: "overdue", title: "A", subtitle: "", href: "", itemId: "1", claimable: true }],
      pending: [{ id: "p-1", kind: "pending", title: "A", subtitle: "", href: "", itemId: "1", claimable: true }],
      signal: [],
    });
    expect(counts.all).toBe(1);
    expect(counts.unassigned + counts.overdue + counts.pending).toBe(3);
    expect(uniqueQueueRows([
      { id: "o-1", kind: "overdue", title: "A", subtitle: "", href: "", itemId: "1", claimable: true },
      { id: "u-1", kind: "unassigned", title: "A", subtitle: "", href: "", itemId: "1", claimable: true },
    ])).toHaveLength(1);
  });
});
