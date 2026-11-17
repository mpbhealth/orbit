import { describe, expect, it } from "vitest";
import { ORBIT_CHARACTER } from "@/lib/assistant/character";
import { classifyAssistantIntent, localTodayKey, resolveTodayKey } from "@/lib/assistant/intent";
import {
  bucketForDue,
  buildMyWorkSnapshot,
  dateKey,
  formatOrbitWorkReply,
} from "@/lib/assistant/my-work";

const USER = "11111111-1111-4111-8111-111111111111";
const WS = "22222222-2222-4222-8222-222222222222";
const BOARD = "33333333-3333-4333-8333-333333333333";

function row(input: {
  id: string;
  name: string;
  dueDate: string | null;
  assigneeId?: string | null;
  completed?: boolean;
}) {
  return {
    id: input.id,
    name: input.name,
    dueDate: input.dueDate,
    assigneeId: input.assigneeId === undefined ? USER : input.assigneeId,
    boardId: BOARD,
    boardName: "Software Development",
    completed: Boolean(input.completed),
    status: input.completed ? "done" : "working on it",
  };
}

describe("Orbit intent", () => {
  it("routes overdue questions to my_work", () => {
    expect(classifyAssistantIntent("are there any overdue tasks")).toEqual({
      kind: "my_work",
      bucket: "overdue",
    });
    expect(classifyAssistantIntent("What's overdue?")).toEqual({
      kind: "my_work",
      bucket: "overdue",
    });
  });

  it("routes due-today and my-work asks", () => {
    expect(classifyAssistantIntent("what's due today")).toEqual({
      kind: "my_work",
      bucket: "today",
    });
    expect(classifyAssistantIntent("show my work")).toEqual({
      kind: "my_work",
      bucket: "all",
    });
  });

  it("does not treat mutations as work reads", () => {
    expect(classifyAssistantIntent("create an overdue reminder")).toEqual({ kind: "open" });
    expect(classifyAssistantIntent("mark overdue tasks done")).toEqual({ kind: "open" });
  });

  it("routes page help", () => {
    expect(classifyAssistantIntent("What can I do on this page?")).toEqual({
      kind: "explain_page",
    });
  });
});

describe("Orbit work facts", () => {
  it("classifies due dates against a calendar day", () => {
    expect(dateKey("2026-09-12T18:00:00.000Z")).toBe("2026-09-12");
    expect(bucketForDue("2026-09-16", "2026-09-17", false)).toBe("overdue");
    expect(bucketForDue("2026-09-17", "2026-09-17", false)).toBe("today");
    expect(bucketForDue("2026-09-18", "2026-09-17", false)).toBe("upcoming");
    expect(bucketForDue("2026-09-16", "2026-09-17", true)).toBe("completed");
  });

  it("answers overdue from counts, never invented names", () => {
    const snapshot = buildMyWorkSnapshot({
      today: "2026-09-17",
      workspaceId: WS,
      userId: USER,
      rows: [
        row({ id: "a", name: "Fix login", dueDate: "2026-09-12" }),
        row({ id: "b", name: "Write brief", dueDate: "2026-09-10" }),
        row({ id: "c", name: "Ship today", dueDate: "2026-09-17" }),
        row({
          id: "d",
          name: "Team overdue",
          dueDate: "2026-09-11",
          assigneeId: "99999999-9999-4999-8999-999999999999",
        }),
        row({ id: "e", name: "Already done", dueDate: "2026-09-01", completed: true }),
      ],
    });

    expect(snapshot.counts.mineOverdue).toBe(2);
    expect(snapshot.counts.mineToday).toBe(1);
    expect(snapshot.counts.workspaceOverdue).toBe(3);
    expect(snapshot.items.mineOverdue.map((item) => item.name)).toEqual([
      "Write brief",
      "Fix login",
    ]);

    const text = formatOrbitWorkReply(snapshot, "overdue");
    expect(text).toContain("Yes — 2 overdue items assigned to you (as of 2026-09-17).");
    expect(text).toContain("Write brief — Software Development — due 2026-09-10");
    expect(text).toContain("3 overdue items in the workspace overall.");
    expect(text).not.toContain("Already done");
  });

  it("says no when nothing is overdue", () => {
    const snapshot = buildMyWorkSnapshot({
      today: "2026-09-17",
      workspaceId: WS,
      userId: USER,
      rows: [row({ id: "c", name: "Ship today", dueDate: "2026-09-17" })],
    });
    expect(formatOrbitWorkReply(snapshot, "overdue")).toBe(
      "No overdue items in this workspace as of 2026-09-17.\n1 item assigned to you due today."
    );
  });

  it("keeps today keys strict", () => {
    expect(resolveTodayKey("2026-09-17")).toBe("2026-09-17");
    expect(resolveTodayKey("nope")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(localTodayKey(new Date(2026, 8, 17))).toBe("2026-09-17");
  });

  it("names the character Orbit", () => {
    expect(ORBIT_CHARACTER.name).toBe("ARYX Navigator");
    expect(ORBIT_CHARACTER.tagline).toContain("don't guess");
  });
});
