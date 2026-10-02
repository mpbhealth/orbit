import { describe, expect, it } from "vitest";
import {
  autoLinkBlocker,
  decideSsoLink,
  isDisabled,
  type LinkInput,
  type OrbitCandidate,
} from "@/lib/accounts/link-policy";

const SUB = "11111111-1111-4111-8111-111111111111";
const OTHER_SUB = "33333333-3333-4333-8333-333333333333";
const ORG = "22222222-2222-4222-8222-222222222222";
const OTHER_ORG = "44444444-4444-4444-8444-444444444444";
const NOW = Date.parse("2026-10-02T12:00:00Z");

function candidate(overrides: Partial<OrbitCandidate> = {}): OrbitCandidate {
  return {
    userId: "orbit-user-1",
    email: "person@example.com",
    emailConfirmed: true,
    bannedUntil: null,
    deletedAt: null,
    boundSub: null,
    legacySub: null,
    isSuperAdmin: false,
    memberships: [{ workspaceId: "ws-1", role: "member", status: "active", accountsOrgId: ORG }],
    guestAccess: [],
    ...overrides,
  };
}

function input(overrides: Partial<LinkInput> = {}): LinkInput {
  return {
    sub: SUB,
    email: "person@example.com",
    emailState: "verified",
    orgId: ORG,
    bound: [],
    byEmail: [],
    now: NOW,
    ...overrides,
  };
}

describe("existing binding by subject", () => {
  it("signs in the bound user whatever the email says now, without touching credentials", () => {
    const bound = candidate({ boundSub: SUB, email: "old@example.com" });
    for (const emailState of ["verified", "unknown", "unverified"] as const) {
      expect(decideSsoLink(input({ bound: [bound], emailState }))).toEqual({
        kind: "link",
        userId: "orbit-user-1",
        method: "existing_link",
        persistBinding: false,
        secureAccount: false,
      });
    }
  });

  it("refuses a banned or deleted bound user", () => {
    const banned = candidate({ boundSub: SUB, bannedUntil: "2099-01-01T00:00:00Z" });
    expect(decideSsoLink(input({ bound: [banned] }))).toMatchObject({
      kind: "refuse",
      code: "account_disabled",
    });
    const deleted = candidate({ boundSub: SUB, deletedAt: "2026-09-01T00:00:00Z" });
    expect(decideSsoLink(input({ bound: [deleted] }))).toMatchObject({ code: "account_disabled" });
  });

  it("fails closed when two Orbit users claim the same subject", () => {
    const decision = decideSsoLink(
      input({ bound: [candidate({ boundSub: SUB }), candidate({ userId: "u2", boundSub: SUB })] })
    );
    expect(decision).toMatchObject({ kind: "refuse", code: "identity_error" });
  });
});

describe("new link by verified email", () => {
  it("auto-links a plain member of this org only, and secures the account", () => {
    expect(decideSsoLink(input({ byEmail: [candidate()] }))).toEqual({
      kind: "link",
      userId: "orbit-user-1",
      method: "verified_email_single_org",
      persistBinding: true,
      secureAccount: true,
    });
  });

  it("auto-links an account with no memberships yet", () => {
    expect(decideSsoLink(input({ byEmail: [candidate({ memberships: [] })] }))).toMatchObject({
      kind: "link",
      method: "verified_email_single_org",
      secureAccount: true,
    });
  });

  it("auto-links a board guest of a workspace in this org", () => {
    const guest = candidate({
      memberships: [],
      guestAccess: [{ boardId: "b1", workspaceId: "ws-1", accountsOrgId: ORG }],
    });
    expect(decideSsoLink(input({ byEmail: [guest] }))).toMatchObject({ kind: "link" });
  });

  it.each([
    ["super admin", candidate({ isSuperAdmin: true })],
    [
      "workspace owner",
      candidate({ memberships: [{ workspaceId: "ws-1", role: "owner", status: "active", accountsOrgId: ORG }] }),
    ],
    [
      "workspace admin",
      candidate({ memberships: [{ workspaceId: "ws-1", role: "admin", status: "active", accountsOrgId: ORG }] }),
    ],
    [
      "deactivated membership",
      candidate({ memberships: [{ workspaceId: "ws-1", role: "member", status: "inactive", accountsOrgId: ORG }] }),
    ],
    [
      "member of another org",
      candidate({
        memberships: [
          { workspaceId: "ws-1", role: "member", status: "active", accountsOrgId: ORG },
          { workspaceId: "ws-2", role: "viewer", status: "active", accountsOrgId: OTHER_ORG },
        ],
      }),
    ],
    [
      "member of an unlinked workspace",
      candidate({ memberships: [{ workspaceId: "ws-3", role: "member", status: "active", accountsOrgId: null }] }),
    ],
    [
      "board guest in another org",
      candidate({
        memberships: [],
        guestAccess: [{ boardId: "b1", workspaceId: "ws-9", accountsOrgId: OTHER_ORG }],
      }),
    ],
    [
      "board guest in an unlinked workspace",
      candidate({ guestAccess: [{ boardId: "b1", workspaceId: "ws-9", accountsOrgId: null }] }),
    ],
    [
      "board guest of a board whose workspace is unknown",
      candidate({ guestAccess: [{ boardId: "b1", workspaceId: null, accountsOrgId: null }] }),
    ],
    ["account whose Orbit email was never confirmed", candidate({ emailConfirmed: false })],
    ["created for another accounts login", candidate({ legacySub: OTHER_SUB })],
  ])("needs an operator for a %s", (_label, c) => {
    expect(decideSsoLink(input({ byEmail: [c] }))).toMatchObject({
      kind: "refuse",
      code: "operator_link_required",
      userId: "orbit-user-1",
    });
  });

  it("needs an operator when bound to another Accounts identity", () => {
    expect(decideSsoLink(input({ byEmail: [candidate({ boundSub: OTHER_SUB })] }))).toMatchObject({
      code: "operator_link_required",
    });
  });

  it("needs an operator when more than one Orbit account has the email", () => {
    const decision = decideSsoLink(
      input({ byEmail: [candidate(), candidate({ userId: "u2", email: "PERSON@example.com" })] })
    );
    expect(decision).toMatchObject({ kind: "refuse", code: "operator_link_required" });
  });

  it("refuses a banned match instead of linking it", () => {
    const decision = decideSsoLink(
      input({ byEmail: [candidate({ bannedUntil: "2099-01-01T00:00:00Z" })] })
    );
    expect(decision).toMatchObject({ code: "account_disabled" });
  });

  it("never treats a near-miss email as a match", () => {
    // `_` would be a wildcard in ilike; exact comparison sees two addresses.
    const decision = decideSsoLink(
      input({ email: "a_b@example.com", byEmail: [candidate({ email: "axb@example.com" })] })
    );
    expect(decision).toEqual({ kind: "create", method: "created" });
    expect(autoLinkBlocker(candidate({ email: "axb@example.com" }), input({ email: "a_b@example.com" }))).toBe(
      "sign-in email differs"
    );
  });

  it("does not auto-link or create a non-ASCII email", () => {
    const email = "pérson@example.com";
    expect(decideSsoLink(input({ email, byEmail: [candidate({ email })] }))).toMatchObject({
      code: "operator_link_required",
    });
    expect(decideSsoLink(input({ email }))).toMatchObject({ code: "operator_link_required" });
  });

  it("does not let a Kelvin sign pass as an ASCII k", () => {
    const kelvin = "Kate@corp.com";
    const kate = candidate({ email: "kate@corp.com" });
    // Not the same address, so no link to kate; and not ASCII, so no new user.
    expect(decideSsoLink(input({ email: kelvin, byEmail: [kate] }))).toMatchObject({
      kind: "refuse",
      code: "operator_link_required",
    });
  });
});

describe("user_metadata never links (it is self-writable)", () => {
  it("does not link an account just because user_metadata names this subject", () => {
    // The attacker signed up with data: { accounts_sub: <victim sub> } and is
    // a super admin with an inactive owner membership elsewhere.
    const forged = candidate({
      legacySub: SUB,
      isSuperAdmin: true,
      memberships: [{ workspaceId: "w", role: "owner", status: "inactive", accountsOrgId: OTHER_ORG }],
    });
    for (const emailState of ["verified", "unknown"] as const) {
      expect(decideSsoLink(input({ emailState, byEmail: [forged] }))).toMatchObject({ kind: "refuse" });
    }
  });

  it("applies the full auto-link checks to an account Orbit's old SSO created", () => {
    const legacy = candidate({ legacySub: SUB, emailConfirmed: false });
    expect(decideSsoLink(input({ byEmail: [legacy] }))).toMatchObject({
      code: "operator_link_required",
    });
    expect(decideSsoLink(input({ byEmail: [candidate({ legacySub: SUB })] }))).toMatchObject({
      kind: "link",
      method: "verified_email_single_org",
      secureAccount: true,
    });
  });
});

describe("compat mode (Accounts does not report email_verified)", () => {
  it("makes no new auto-link to an existing account", () => {
    expect(decideSsoLink(input({ emailState: "unknown", byEmail: [candidate()] }))).toMatchObject({
      kind: "refuse",
      code: "accounts_outdated",
    });
  });

  it("creates no new Orbit user for an address Accounts has not vouched for", () => {
    expect(decideSsoLink(input({ emailState: "unknown" }))).toMatchObject({
      kind: "refuse",
      code: "accounts_outdated",
    });
  });

  it("still signs in an existing link", () => {
    expect(
      decideSsoLink(input({ emailState: "unknown", bound: [candidate({ boundSub: SUB })] }))
    ).toMatchObject({ kind: "link", method: "existing_link" });
  });
});

describe("explicitly unverified email", () => {
  it("never creates or links", () => {
    expect(decideSsoLink(input({ emailState: "unverified" }))).toMatchObject({ code: "email_unverified" });
    expect(decideSsoLink(input({ emailState: "unverified", byEmail: [candidate()] }))).toMatchObject({
      code: "email_unverified",
    });
    expect(
      decideSsoLink(input({ emailState: "unverified", byEmail: [candidate({ legacySub: SUB })] }))
    ).toMatchObject({ code: "email_unverified" });
  });
});

describe("disabled accounts", () => {
  it("treats a future or unparseable ban as disabled", () => {
    expect(isDisabled(candidate({ bannedUntil: "2099-01-01T00:00:00Z" }), NOW)).toBe(true);
    expect(isDisabled(candidate({ bannedUntil: "garbage" }), NOW)).toBe(true);
    expect(isDisabled(candidate({ bannedUntil: "2020-01-01T00:00:00Z" }), NOW)).toBe(false);
    expect(isDisabled(candidate(), NOW)).toBe(false);
  });
});
