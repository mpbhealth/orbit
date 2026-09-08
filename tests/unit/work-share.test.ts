import { describe, expect, it } from "vitest";
import { orbitWorkNotice, orbitWorkNoticeHtml, orbitWorkNoticeText } from "@/lib/mail/orbit-email";
import { mailWorkNoun, shareMailBody, shareMailSubject } from "@/lib/mail/work-share";

describe("mail work share copy", () => {
  it("names tasks and boards correctly", () => {
    expect(mailWorkNoun("item")).toBe("task");
    expect(mailWorkNoun("board")).toBe("board");
  });

  it("builds a mailbox share with a deep link", () => {
    expect(shareMailSubject("item", "Launch plan")).toBe("Shared with you: Launch plan");
    expect(
      shareMailBody({
        targetType: "board",
        name: "Q3",
        url: "https://orbit.aryx.pro/workspaces/abc/boards/123",
        fromName: "Vinnie",
      })
    ).toContain("https://orbit.aryx.pro/workspaces/abc/boards/123");
    expect(
      shareMailBody({
        targetType: "item",
        name: "Launch plan",
        url: "https://orbit.aryx.pro/workspaces/abc/boards/123?item=456",
        fromName: "Vinnie",
      })
    ).toContain("shared the task “Launch plan”");
  });
});

describe("orbit work notice", () => {
  it("builds share, invite, and assign copy with a deep link", () => {
    const shared = orbitWorkNotice({
      action: "share",
      targetType: "item",
      name: "Launch plan",
      url: "/workspaces/abc/boards/123?item=456",
      fromName: "Vinnie",
      workspaceName: "Ops",
    });
    expect(shared.subject).toBe("Shared with you: Launch plan");
    expect(shared.actionUrl).toContain("/workspaces/abc/boards/123?item=456");
    expect(orbitWorkNoticeText(shared)).toContain("Open task");
    expect(orbitWorkNoticeHtml(shared)).toContain("ARYX Orbit");

    const invited = orbitWorkNotice({
      action: "invite",
      targetType: "board",
      name: "Q3",
      url: "https://orbit.aryx.pro/workspaces/abc/boards/123",
      fromName: "Vinnie",
    });
    expect(invited.headline).toContain("Q3");
    expect(invited.actionUrl).toBe("https://orbit.aryx.pro/workspaces/abc/boards/123");
  });
});
