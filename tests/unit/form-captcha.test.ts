import { afterEach, describe, expect, it, vi } from "vitest";
import { createFormCaptcha, verifyFormCaptcha } from "@/lib/forms/captcha";

describe("form captcha", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("accepts the signed answer and rejects a wrong one", () => {
    const { token } = createFormCaptcha();
    const payload = token.slice(token.indexOf(".") + 1);
    const sum = payload.split(":")[0];
    expect(verifyFormCaptcha(token, sum)).toBe(true);
    expect(verifyFormCaptcha(token, Number(sum) + 1)).toBe(false);
  });

  it("rejects missing, forged, or expired tokens", () => {
    expect(verifyFormCaptcha(undefined, "4")).toBe(false);
    expect(verifyFormCaptcha("not-a-token", "4")).toBe(false);

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const { token } = createFormCaptcha();
    const sum = token.slice(token.indexOf(".") + 1).split(":")[0];
    vi.setSystemTime(new Date("2026-01-01T00:31:00Z"));
    expect(verifyFormCaptcha(token, sum)).toBe(false);
  });
});
