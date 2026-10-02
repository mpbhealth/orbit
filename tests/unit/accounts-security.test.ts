import { describe, expect, it } from "vitest";
import {
  accountsLoginUrl,
  accountsRedeemConfig,
  isAllowedAccountsApiUrl,
  isPublishableAccountsKey,
  resolveAccountsPublicUrl,
} from "@/lib/accounts/config";
import { isSafeInternalPath, safeInternalPath } from "@/lib/auth/safe-path";
import { loginErrorMessage } from "@/lib/auth/login-errors";

/** A structurally valid, unsigned JWT with the given role (test fixture only). */
function fakeJwt(role: string): string {
  const enc = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ role, iss: "supabase" })}.signature`;
}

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

describe("Accounts API URL allowlist", () => {
  it("allows hosted Supabase https URLs and local stacks", () => {
    expect(isAllowedAccountsApiUrl("https://nubejeaijuivdhggewkl.supabase.co")).toBe(true);
    expect(isAllowedAccountsApiUrl("http://127.0.0.1:54321")).toBe(true);
  });

  it("rejects non-https and non-supabase hosts", () => {
    expect(isAllowedAccountsApiUrl("http://nubejeaijuivdhggewkl.supabase.co")).toBe(false);
    expect(isAllowedAccountsApiUrl("https://evil.example")).toBe(false);
    expect(isAllowedAccountsApiUrl("https://supabase.co.evil.example")).toBe(false);
    expect(isAllowedAccountsApiUrl("not a url")).toBe(false);
  });
});

describe("Accounts key classification", () => {
  it("accepts only publishable / anon keys", () => {
    expect(isPublishableAccountsKey("sb_publishable_abc123")).toBe(true);
    expect(isPublishableAccountsKey(fakeJwt("anon"))).toBe(true);
  });

  it("refuses secret, service-role and malformed keys", () => {
    expect(isPublishableAccountsKey("sb_secret_abc123")).toBe(false);
    expect(isPublishableAccountsKey(fakeJwt("service_role"))).toBe(false);
    expect(isPublishableAccountsKey(fakeJwt("authenticated"))).toBe(false);
    expect(isPublishableAccountsKey("plain-string")).toBe(false);
    expect(isPublishableAccountsKey("")).toBe(false);
    expect(isPublishableAccountsKey(undefined)).toBe(false);
  });
});

describe("Accounts redeem configuration", () => {
  const url = "https://nubejeaijuivdhggewkl.supabase.co";

  it("uses the URL origin and the publishable key", () => {
    const config = accountsRedeemConfig({
      ACCOUNTS_SUPABASE_URL: `${url}/`,
      ACCOUNTS_ANON_KEY: "sb_publishable_abc123",
    });
    expect(config).toEqual({ ok: true, url, publishableKey: "sb_publishable_abc123" });
  });

  it("never falls back to the retired service-role variable", () => {
    const config = accountsRedeemConfig({
      ACCOUNTS_SUPABASE_URL: url,
      ACCOUNTS_SERVICE_ROLE_KEY: fakeJwt("service_role"),
    });
    expect(config.ok).toBe(false);
  });

  it("refuses a privileged key placed in ACCOUNTS_ANON_KEY", () => {
    expect(
      accountsRedeemConfig({ ACCOUNTS_SUPABASE_URL: url, ACCOUNTS_ANON_KEY: "sb_secret_x" }).ok
    ).toBe(false);
    expect(
      accountsRedeemConfig({
        ACCOUNTS_SUPABASE_URL: url,
        ACCOUNTS_ANON_KEY: fakeJwt("service_role"),
      }).ok
    ).toBe(false);
  });

  it("refuses a missing or foreign URL", () => {
    expect(accountsRedeemConfig({ ACCOUNTS_ANON_KEY: "sb_publishable_x" }).ok).toBe(false);
    expect(
      accountsRedeemConfig({
        ACCOUNTS_SUPABASE_URL: "https://evil.example",
        ACCOUNTS_ANON_KEY: "sb_publishable_x",
      }).ok
    ).toBe(false);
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

describe("Login error copy", () => {
  it("maps every SSO code to fixed copy", () => {
    for (const code of [
      "missing_sso_ticket",
      "sso_failed",
      "sso_unavailable",
      "sso_account_disabled",
      "sso_email_unverified",
      "sso_operator_link_required",
    ]) {
      expect(loginErrorMessage(code)).toEqual(expect.any(String));
    }
    expect(loginErrorMessage("sso_operator_link_required")).toMatch(/administrator/);
  });

  it("shows nothing for unknown or crafted codes", () => {
    expect(loginErrorMessage("<script>alert(1)</script>")).toBeNull();
    expect(loginErrorMessage("toString")).toBeNull();
    expect(loginErrorMessage("__proto__")).toBeNull();
    expect(loginErrorMessage(null)).toBeNull();
  });
});
