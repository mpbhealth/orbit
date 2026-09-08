import { describe, it, expect } from "vitest";
import { firstMountedTip } from "@/lib/learn/tips";

describe("firstMountedTip", () => {
  it("picks the first catalog tip that is mounted and not dismissed", () => {
    expect(firstMountedTip(["os.dock-search", "station.mission-modes"], [])).toBe(
      "station.mission-modes"
    );
    expect(
      firstMountedTip(["os.dock-search", "station.mission-modes"], ["station.mission-modes"])
    ).toBe("os.dock-search");
  });

  it("returns null when every mounted tip is dismissed", () => {
    expect(firstMountedTip(["os.dock-search"], ["os.dock-search"])).toBeNull();
    expect(firstMountedTip([], [])).toBeNull();
  });
});
