import { describe, expect, it } from "vitest";
import { criticalPathIds } from "@/lib/gantt/critical-path";

describe("criticalPathIds", () => {
  it("marks the longest dependency chain", () => {
    const nodes = [
      { id: "a", start: "2026-01-01", due: "2026-01-05" },
      { id: "b", start: "2026-01-06", due: "2026-01-10" },
      { id: "c", start: "2026-01-01", due: "2026-01-02" },
    ];
    const critical = criticalPathIds(nodes, [
      { sourceId: "a", targetId: "b" },
      { sourceId: "c", targetId: "b" },
    ]);
    expect([...critical].sort()).toEqual(["a", "b"]);
  });

  it("returns empty when there are no dated items", () => {
    expect(criticalPathIds([], [])).toEqual(new Set());
  });
});
