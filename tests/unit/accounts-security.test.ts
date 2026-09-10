import { describe, expect, it } from "vitest";
import { publicAccountsError } from "@/lib/accounts/errors";
import { isAllowedAccountsAdminUrl, resolveAccountsPublicUrl } from "@/lib/accounts/config";
import { isSafeInternalPath, safeInternalPath } from "@/lib/auth/safe-path";

describe("Accounts public URL allowlist", () => {
  it("keeps the ARYX Accounts host", () => {
    expect(resolveAccountsPublicUrl("https://accounts.aryx.pro")).toBe(
      "https://accounts.aryx.pro"
    );
    expect(resolveAccountsPublicUrl("https://accounts.aryx.pro/")).toBe(
      "https://accounts.aryx.pro"
    );
  });

  it("rejects foreign or non-https hosts", () => {
    expect(resolveAccountsPublicUrl("https://evil.example")).toBe("https://accounts.aryx.pro");
    expect(resolveAccountsPublicUrl("http://accounts.aryx.pro")).toBe(
      "https://accounts.aryx.pro"
    );
  });
});

describe("Accounts admin URL allowlist", () => {
  it("allows hosted Supabase https URLs", () => {
    expect(isAllowedAccountsAdminUrl("https://nubejeaijuivdhggewkl.supabase.co")).toBe(true);
  });

  it("rejects non-https and non-supabase hosts", () => {
    expect(isAllowedAccountsAdminUrl("http://nubejeaijuivdhggewkl.supabase.co")).toBe(false);
    expect(isAllowedAccountsAdminUrl("https://evil.example")).toBe(false);
  });
});

describe("Accounts error copy", () => {
  it("does not echo provider details", () => {
    expect(publicAccountsError("permission denied for table org_invitations")).toBe(
      "ARYX Accounts request failed. Try again or contact an Orbit host admin."
    );
  });
});

describe("SSO next path", () => {
  it("accepts same-origin paths only", () => {
    expect(isSafeInternalPath("/home")).toBe(true);
    expect(isSafeInternalPath("/workspaces/abc")).toBe(true);
    expect(safeInternalPath("//evil.com")).toBe("/home");
    expect(safeInternalPath("/\\evil.com")).toBe("/home");
    expect(safeInternalPath("https://evil.com")).toBe("/home");
    expect(safeInternalPath("https://orbit.aryx.pro/home")).toBe("/home");
  });
});
