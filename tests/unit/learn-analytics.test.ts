import { describe, expect, it } from "vitest";
import {
  isHelpEventName,
  isHelpSubjectId,
  summarizeHelpEvents,
} from "@/lib/learn/analytics";

describe("help analytics helpers", () => {
  it("accepts only the three privacy-safe event names", () => {
    expect(isHelpEventName("lesson_complete")).toBe(true);
    expect(isHelpEventName("tour_skip")).toBe(true);
    expect(isHelpEventName("user_viewed")).toBe(false);
  });

  it("accepts catalog ids and rejects PII-like subjects", () => {
    expect(isHelpSubjectId("welcome.station-dock")).toBe(true);
    expect(isHelpSubjectId("boards.table")).toBe(true);
    expect(isHelpSubjectId("user@example.com")).toBe(false);
    expect(isHelpSubjectId("Jane Doe")).toBe(false);
    expect(isHelpSubjectId("lesson/id")).toBe(false);
  });

  it("sums counts without needing a user id", () => {
    const summary = summarizeHelpEvents([
      { day: "2026-09-01", event_name: "lesson_complete", subject_id: "start.welcome", count: 2 },
      { day: "2026-09-01", event_name: "tour_skip", subject_id: "welcome.station-dock", count: 1 },
    ]);
    expect(summary.totals.lesson_complete).toBe(2);
    expect(summary.totals.tour_skip).toBe(1);
    expect(summary.totals.tour_complete).toBe(0);
  });
});
