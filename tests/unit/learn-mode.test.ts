import { describe, expect, it } from "vitest";
import { firstMountedTip, isCoachmarkVisible } from "@/lib/learn/tips";
import { spotsForPath, searchSpotText } from "@/lib/learn/spots";
import { lessonVideoPath } from "@/lib/learn/video-manifest";

describe("Learn mode helpers", () => {
  it("keeps one first-run tip at a time", () => {
    expect(firstMountedTip(["boards.views", "os.dock-search"], [])).toBe("os.dock-search");
    expect(firstMountedTip(["boards.views"], ["os.dock-search"])).toBe("boards.views");
  });

  it("does not show a coachmark in Learn mode", () => {
    expect(isCoachmarkVisible(true, firstMountedTip(["boards.views"], []) === "boards.views")).toBe(
      false
    );
  });

  it("lists path-specific spots before falling back to global chrome", () => {
    const importSpots = spotsForPath("/workspaces/ws-1/import");
    expect(importSpots.some((spot) => spot.id === "migrate.source")).toBe(true);
    const unknown = spotsForPath("/login");
    expect(unknown.every((spot) => spot.global)).toBe(true);
  });

  it("searches spot titles including monday copy", () => {
    const hits = searchSpotText("workdocs");
    expect(hits.some((spot) => spot.id === "docs.list" || spot.lessonId === "docs.workspace")).toBe(
      true
    );
  });

  it("builds lesson video paths from ids", () => {
    expect(lessonVideoPath("boards.table")).toBe("/media/learn/boards-table.webm");
    expect(lessonVideoPath("migrate.monday")).toBe("/media/learn/migrate-monday.webm");
  });
});
