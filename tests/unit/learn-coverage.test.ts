import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { LESSONS, getLesson } from "@/lib/learn/catalog";
import { MONDAY_HINTS } from "@/lib/learn/monday-hints";
import { lessonIdForPath } from "@/lib/learn/path-map";
import { SPOTS, getSpot } from "@/lib/learn/spots";
import { TOURS, getTour } from "@/lib/learn/tours";
import { ROLE_LEARNING_PATHS } from "@/lib/learn/role-paths";
import { GETTING_STARTED_ITEMS } from "@/lib/learn/checklist";
import { hasHostedLessonVideo } from "@/lib/learn/video-manifest";
import { WORKSPACE_PAGES } from "@/lib/nav/routes";
import { isCoachmarkVisible } from "@/lib/learn/tips";

const WS = "/workspaces/ws-1";

describe("Learning Center coverage", () => {
  it("maps every workspace page to a real lesson (never start.welcome)", () => {
    for (const page of WORKSPACE_PAGES) {
      const id = lessonIdForPath(`${WS}/${page}`);
      expect(id, page).toBeTruthy();
      expect(id, page).not.toBe("start.welcome");
      expect(getLesson(id!), page).toBeTruthy();
    }
  });

  it("maps board suffixes, global, join, and form routes", () => {
    const cases: Array<[string, string]> = [
      [`${WS}/boards/b1/kanban`, "boards.kanban"],
      [`${WS}/boards/b1/calendar`, "boards.calendar"],
      [`${WS}/boards/b1/timeline`, "boards.timeline"],
      [`${WS}/boards/b1/chart`, "boards.chart"],
      [`${WS}/boards/b1/workload`, "boards.chart"],
      [`${WS}/boards/b1/forms`, "boards.forms"],
      [`${WS}/boards/b1`, "boards.table"],
      [`${WS}/boards`, "boards.table"],
      ["/my-work", "mywork.inbox"],
      ["/notifications", "notifications.inbox"],
      ["/profile", "profile.account"],
      ["/home", "start.workspace"],
      ["/forms/intake", "forms.public"],
      ["/join/board/token", "join.share"],
      ["/join/guest/token", "join.share"],
      [`${WS}/mail`, "mail.inbox"],
      [`${WS}/docs`, "docs.workspace"],
      [`${WS}/import`, "migrate.import"],
      [`${WS}/recycle-bin`, "boards.recycle"],
    ];
    for (const [path, expected] of cases) {
      expect(lessonIdForPath(path), path).toBe(expected);
    }
  });

  it("only falls back to start.welcome on /learn", () => {
    expect(lessonIdForPath("/learn")).toBe("start.welcome");
    expect(lessonIdForPath("/learn/migrate.monday")).toBe("start.welcome");
    expect(lessonIdForPath("/login")).toBeNull();
    expect(lessonIdForPath("/")).toBeNull();
  });

  it("gives every lesson a monday.com hint and a live page or hosted clip", () => {
    const ids = LESSONS.map((lesson) => lesson.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const lesson of LESSONS) {
      expect(lesson.mondayHint || MONDAY_HINTS[lesson.id], lesson.id).toBeTruthy();
      expect(Boolean(lesson.tourId || lesson.tryPath), lesson.id).toBe(true);
    }
  });

  it("covers every spot with a monday hint via the lesson map", () => {
    for (const spot of SPOTS) {
      expect(spot.mondayHint || MONDAY_HINTS[spot.lessonId], spot.id).toBeTruthy();
    }
  });

  it("keeps hosted welcome/board clips on disk", () => {
    for (const id of ["start.welcome", "start.workspace", "station.overview", "boards.table"]) {
      expect(hasHostedLessonVideo(id)).toBe(true);
      expect(getLesson(id)?.videoUrl).toMatch(/^\/media\/learn\/[\w-]+\.webm$/);
    }
  });

  it("registers unique spots that point at real lessons", () => {
    const ids = SPOTS.map((spot) => spot.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const spot of SPOTS) {
      expect(getSpot(spot.id)).toEqual(spot);
      expect(getLesson(spot.lessonId), spot.id).toBeTruthy();
    }
  });

  it("resolves every lesson tourId", () => {
    for (const lesson of LESSONS) {
      if (!lesson.tourId) continue;
      expect(getTour(lesson.tourId), `${lesson.id} -> ${lesson.tourId}`).toBeTruthy();
    }
  });

  it("has unique tour ids", () => {
    const ids = TOURS.map((tour) => tour.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("prepends monday lessons on every role path", () => {
    for (const path of Object.values(ROLE_LEARNING_PATHS)) {
      expect(path.lessonIds.slice(0, 2)).toEqual(["migrate.monday", "migrate.import"]);
      for (const id of path.lessonIds) {
        expect(getLesson(id), id).toBeTruthy();
      }
    }
  });

  it("includes monday checklist items", () => {
    expect(GETTING_STARTED_ITEMS.some((item) => item.id === "monday")).toBe(true);
    expect(GETTING_STARTED_ITEMS.some((item) => item.id === "import")).toBe(true);
  });

  it("mounts every LearnSpot id in product UI", () => {
    const haystack = execSync(
      "rg -l --glob '*.tsx' --glob '!spots.ts' 'LearnSpot|learnSpotId|DOCK_SPOT_IDS' src",
      { encoding: "utf8" }
    )
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    for (const spot of SPOTS) {
      const mounted =
        haystack.includes(`id="${spot.id}"`) ||
        haystack.includes(`id={'${spot.id}'}`) ||
        haystack.includes(`learnSpotId: "${spot.id}"`) ||
        haystack.includes(`"${spot.id}"`);
      expect(mounted, spot.id).toBe(true);
    }
  });

  it("does not use FeatureDemo cartoons as lesson media", () => {
    const media = readFileSync(
      resolve(process.cwd(), "src/components/learn/LessonMedia.tsx"),
      "utf8"
    );
    const player = readFileSync(
      resolve(process.cwd(), "src/components/learn/LessonPlayer.tsx"),
      "utf8"
    );
    expect(media).not.toMatch(/FeatureDemo/);
    expect(player).not.toMatch(/FeatureDemo/);
  });

  it("hides first-run coachmarks while Learn mode is on", () => {
    expect(isCoachmarkVisible(true, true)).toBe(false);
    expect(isCoachmarkVisible(false, true)).toBe(true);
    expect(isCoachmarkVisible(false, false)).toBe(false);
  });
});
