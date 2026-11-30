import { describe, expect, it } from "vitest";
import { isForeignSsoNavigation, ssoRateLimitKey } from "@/lib/accounts/request-guard";

function headers(values: Record<string, string>) {
  return new Headers(values);
}

describe("/auth/sso request guard", () => {
  it("allows the same-origin hop from /sso/callback and direct opens", () => {
    expect(isForeignSsoNavigation(headers({ "sec-fetch-site": "same-origin" }))).toBe(false);
    expect(isForeignSsoNavigation(headers({ "sec-fetch-site": "none" }))).toBe(false);
    expect(isForeignSsoNavigation(headers({}))).toBe(false);
  });

  it("refuses a link from another site or a sibling subdomain", () => {
    expect(isForeignSsoNavigation(headers({ "sec-fetch-site": "cross-site" }))).toBe(true);
    expect(isForeignSsoNavigation(headers({ "sec-fetch-site": "same-site" }))).toBe(true);
    expect(isForeignSsoNavigation(headers({ "sec-fetch-site": "Cross-Site" }))).toBe(true);
  });

  it("rate-limits by the first forwarded hop", () => {
    expect(ssoRateLimitKey(headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe(
      "auth-sso:203.0.113.9"
    );
    expect(ssoRateLimitKey(headers({}))).toBe("auth-sso:unknown");
  });
});
