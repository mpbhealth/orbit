import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ARYX_BRAND } from "@/lib/aryx-brand";
import { authHookKind, normalizeHookSecret, verifySendEmailHook } from "@/lib/mail/auth-hook";
import { orbitBrandedEmailHtml } from "@/lib/mail/branded-email";
import {
  orbitAuthEmailCopy,
  orbitAuthEmailHtml,
  orbitAuthTemplateDrafts,
  orbitAuthTemplateHtml,
  orbitWorkNoticeTemplateDraft,
} from "@/lib/mail/orbit-auth-email";
import { orbitWorkNotice, orbitWorkNoticeHtml } from "@/lib/mail/orbit-email";

describe("ARYX Orbit branded email", () => {
  it("uses brand-kit colors, mark, and legal footer", () => {
    const html = orbitWorkNoticeHtml(
      orbitWorkNotice({
        action: "share",
        targetType: "item",
        name: "Launch plan",
        url: "/workspaces/abc/boards/123?item=456",
        fromName: "Vinnie",
        workspaceName: "Ops",
      })
    );

    expect(html).toContain(ARYX_BRAND.colors.ink);
    expect(html).toContain(ARYX_BRAND.colors.brandOrange);
    expect(html).toContain(ARYX_BRAND.colors.solarYellow);
    expect(html).toContain(ARYX_BRAND.colors.softWhite);
    expect(html).toContain("aryx-mark.png");
    expect(html).toContain("ARYX Orbit");
    expect(html).toContain(ARYX_BRAND.legal.privacy);
    expect(html).toContain(ARYX_BRAND.legal.terms);
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain('cellpadding="0"');
  });

  it("covers the same auth set as other ARYX apps", () => {
    const aliases = orbitAuthTemplateDrafts().map((draft) => draft.alias);
    expect(aliases).toEqual([
      "orbit-confirm-email",
      "orbit-reset-password",
      "orbit-magic-link",
      "orbit-invite",
      "orbit-email-change",
      "orbit-reauthentication",
      "orbit-welcome",
      "orbit-password-updated",
    ]);
    expect(orbitAuthEmailCopy("signup").subject).toContain("Confirm");
    expect(orbitAuthEmailCopy("recovery").subject).toContain("Reset");
    expect(orbitAuthEmailHtml("recovery", { actionUrl: "https://orbit.aryx.pro/reset" })).toContain(
      "https://orbit.aryx.pro/reset"
    );
    expect(orbitAuthTemplateHtml("signup")).toContain("{{{ACTION_LINK}}}");
    expect(orbitWorkNoticeTemplateDraft().alias).toBe("orbit-work-notice");
  });

  it("keeps placeholder variables raw in template HTML", () => {
    const html = orbitBrandedEmailHtml(
      {
        title: "ARYX Orbit",
        eyebrow: "{{{EYEBROW}}}",
        headline: "{{{HEADLINE}}}",
        intro: "{{{INTRO}}}",
        actionLabel: "{{{ACTION_LABEL}}}",
        actionUrl: "{{{ACTION_LINK}}}",
        appUrl: "{{{APP_URL}}}",
      },
      { raw: true }
    );
    expect(html).toContain("{{{ACTION_LINK}}}");
    expect(html).not.toContain("&lt;");
  });
});

describe("send email hook", () => {
  it("maps supabase auth actions and verifies standard webhooks", () => {
    expect(authHookKind("signup")).toBe("signup");
    expect(authHookKind("recovery")).toBe("recovery");
    expect(authHookKind("magiclink")).toBe("magiclink");
    expect(authHookKind("unknown")).toBeNull();

    const rawSecret = "v1,whsec_dGVzdHNlY3JldGZvcmhvb2sxMjM0NTY=";
    const key = Buffer.from(normalizeHookSecret(rawSecret), "base64");
    const payload = JSON.stringify({ user: { email: "a@b.com" } });
    const id = "msg_1";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = createHmac("sha256", key)
      .update(`${id}.${timestamp}.${payload}`)
      .digest("base64");
    const headers = new Headers({
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${signature}`,
    });
    expect(verifySendEmailHook(payload, headers, rawSecret)).toBe(true);
    expect(verifySendEmailHook(payload, new Headers({ authorization: `Bearer ${rawSecret}` }), rawSecret)).toBe(
      true
    );
    expect(verifySendEmailHook(payload, headers, "v1,whsec_other")).toBe(false);
  });
});
