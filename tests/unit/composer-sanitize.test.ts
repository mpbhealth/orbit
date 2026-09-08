import { describe, expect, it } from "vitest";
import { htmlToPlainText, sanitizeComposerHtml } from "@/lib/composer/sanitize";
import { buildStoragePath } from "@/lib/files/path";
import { isGatedTool } from "@/lib/assistant/confirm";

describe("composer sanitize", () => {
  it("strips scripts and keeps basic marks", () => {
    const html = sanitizeComposerHtml(
      `<p>Hi <strong>Dana</strong></p><script>alert(1)</script><a href="javascript:alert(1)">x</a>`
    );
    expect(html).toContain("<strong>Dana</strong>");
    expect(html).not.toContain("script");
    expect(html).not.toContain("javascript:");
  });

  it("converts html to plain text", () => {
    expect(htmlToPlainText("<p>Hello <em>world</em></p>")).toBe("Hello world");
  });
});

describe("file ingest path", () => {
  it("scopes files under workspace and owner", () => {
    const path = buildStoragePath(
      "98cec9ac-6aaa-4412-a24f-d0eedc3dc9b1",
      "channel_message",
      "11111111-1111-1111-1111-111111111111",
      "Q2 Report.pdf",
      1700000000000
    );
    expect(path).toBe(
      "98cec9ac-6aaa-4412-a24f-d0eedc3dc9b1/channel_message/11111111-1111-1111-1111-111111111111/1700000000000-Q2_Report.pdf"
    );
  });
});

describe("assistant gates", () => {
  it("requires confirm for send tools", () => {
    expect(isGatedTool("send_channel_message")).toBe(true);
    expect(isGatedTool("send_notification_email")).toBe(true);
    expect(isGatedTool("draft_mailbox_email")).toBe(true);
    expect(isGatedTool("create_item")).toBe(false);
  });
});
