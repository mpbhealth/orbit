import { describe, expect, it } from "vitest";
import { publicAccountsError } from "@/lib/accounts/errors";
import { accountsInviteFromExisting } from "@/lib/accounts/invite-result";
import {
  accountsLoginUrl,
  isAllowedAccountsAdminUrl,
  resolveAccountsPublicUrl,
} from "@/lib/accounts/config";
import { isSafeInternalPath, safeInternalPath } from "@/lib/auth/safe-path";

describe("Accounts public URL allowlist", () => {
  it("keeps the ARYX Accounts hosts", () => {
    expect(resolveAccountsPublicUrl("https://app.aryx.pro")).toBe("https://app.aryx.pro");
    expect(resolveAccountsPublicUrl("https://app.aryx.pro/")).toBe("https://app.aryx.pro");
    expect(resolveAccountsPublicUrl("https://accounts.aryx.pro")).toBe(
      "https://accounts.aryx.pro"
    );
    expect(resolveAccountsPublicUrl("https://accounts.aryx.pro/")).toBe(
      "https://accounts.aryx.pro"
    );
  });

  it("rejects foreign or non-https hosts", () => {
    expect(resolveAccountsPublicUrl("https://evil.example")).toBe("https://app.aryx.pro");
    expect(resolveAccountsPublicUrl("http://accounts.aryx.pro")).toBe("https://app.aryx.pro");
  });
});

describe("Accounts login handoff", () => {
  it("sends users through hub Open, not an absolute return_to", () => {
    const url = new URL(accountsLoginUrl());
    expect(url.origin).toBe("https://app.aryx.pro");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("app")).toBe("orbit");
    expect(url.searchParams.get("next")).toBe("/open/orbit");
    expect(url.searchParams.get("return_to")).toBeNull();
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

describe("Accounts invite reuse", () => {
  it("keeps the existing token when Accounts cannot resend mail", () => {
    const existing = {
      id: "inv-1",
      token: "token-1",
      expires_at: "2026-09-21T00:00:00Z",
    };
    expect(accountsInviteFromExisting(existing)).toEqual(existing);
    expect(
      accountsInviteFromExisting(existing, {
        token: "token-2",
        expires_at: "2026-09-28T00:00:00Z",
      })
    ).toEqual({
      id: "inv-1",
      token: "token-2",
      expires_at: "2026-09-28T00:00:00Z",
    });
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
