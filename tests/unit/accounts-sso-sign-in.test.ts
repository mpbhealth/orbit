import { describe, expect, it, vi } from "vitest";
import type { OrbitCandidate } from "@/lib/accounts/link-policy";
import type { RedeemResult, RedeemedClaims } from "@/lib/accounts/redeem";
import { ssoSignIn, type SsoAuditEvent, type SsoSignInDeps } from "@/lib/accounts/sso-sign-in";

const SUB = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";
const TICKET = "a".repeat(64);

function claims(overrides: Partial<RedeemedClaims> = {}): RedeemedClaims {
  return {
    sub: SUB,
    email: "person@example.com",
    full_name: "Person",
    org_id: ORG,
    org_name: "Org",
    org_slug: "org",
    member_role: "member",
    license_status: null,
    trial_ends_at: null,
    emailState: "verified",
    ...overrides,
  };
}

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
    memberships: [],
    guestAccess: [],
    ...overrides,
  };
}

function deps(overrides: Partial<SsoSignInDeps> = {}) {
  const audits: SsoAuditEvent[] = [];
  const base: SsoSignInDeps = {
    redeem: vi.fn(async (): Promise<RedeemResult> => ({ ok: true, claims: claims() })),
    findCandidates: vi.fn(async () => ({ bound: [], byEmail: [] })),
    createUser: vi.fn(async () => ({ userId: "new-user" })),
    updateAppMetadata: vi.fn(async () => ({})),
    mintSession: vi.fn(async (email: string) => ({
      userId: email === "person@example.com" ? "orbit-user-1" : "other",
    })),
    secureAccount: vi.fn(async () => ({})),
    signOut: vi.fn(async () => {}),
    log: vi.fn(),
    activateInvites: vi.fn(async () => ({ workspaceIds: ["ws-1"] })),
    audit: vi.fn(async (event: SsoAuditEvent) => {
      audits.push(event);
    }),
    ...overrides,
  };
  return { deps: base, audits };
}

describe("ssoSignIn", () => {
  it("creates a user with the binding in app_metadata and audits the sign-in", async () => {
    const { deps: d, audits } = deps({
      mintSession: vi.fn(async () => ({ userId: "new-user" })),
    });
    const outcome = await ssoSignIn(TICKET, d);
    expect(outcome).toEqual({ ok: true, userId: "new-user", method: "created", workspaceIds: ["ws-1"] });
    expect(d.createUser).toHaveBeenCalledWith({
      email: "person@example.com",
      fullName: "Person",
      appMetadata: expect.objectContaining({
        accounts_sub: SUB,
        accounts_link_method: "created",
        accounts_org_id: ORG,
      }),
    });
    expect(d.activateInvites).toHaveBeenCalledWith({
      email: "person@example.com",
      emailVerified: true,
      userId: "new-user",
      accountsOrgId: ORG,
    });
    expect(audits).toEqual([
      expect.objectContaining({
        action: "auth.sso_login",
        userId: "new-user",
        sub: SUB,
        metadata: expect.objectContaining({ link_method: "created", email_state: "verified" }),
      }),
    ]);
  });

  it("secures the account, then records the binding, when it auto-links a verified single match", async () => {
    const order: string[] = [];
    const { deps: d, audits } = deps({
      findCandidates: vi.fn(async () => ({ bound: [], byEmail: [candidate()] })),
      mintSession: vi.fn(async () => {
        order.push("mint");
        return { userId: "orbit-user-1" };
      }),
      secureAccount: vi.fn(async () => {
        order.push("secure");
        return {};
      }),
      updateAppMetadata: vi.fn(async () => {
        order.push("bind");
        return {};
      }),
    });
    const outcome = await ssoSignIn(TICKET, d);
    expect(outcome).toMatchObject({ ok: true, userId: "orbit-user-1", method: "verified_email_single_org" });
    expect(order).toEqual(["mint", "secure", "bind"]);
    expect(d.secureAccount).toHaveBeenCalledWith("orbit-user-1");
    expect(d.updateAppMetadata).toHaveBeenCalledWith(
      "orbit-user-1",
      expect.objectContaining({ accounts_sub: SUB, accounts_link_method: "verified_email_single_org" })
    );
    expect(d.createUser).not.toHaveBeenCalled();
    expect(audits[0]).toMatchObject({
      action: "auth.sso_login",
      metadata: expect.objectContaining({ account_secured: true }),
    });
  });

  it("refuses without binding, and drops the minted session, when securing the account fails", async () => {
    const { deps: d, audits } = deps({
      findCandidates: vi.fn(async () => ({ bound: [], byEmail: [candidate()] })),
      secureAccount: vi.fn(async () => ({ error: "session revocation failed" })),
    });
    expect(await ssoSignIn(TICKET, d)).toEqual({ ok: false, errorParam: "sso_failed" });
    expect(d.updateAppMetadata).not.toHaveBeenCalled();
    expect(d.signOut).toHaveBeenCalledTimes(1);
    expect(d.activateInvites).not.toHaveBeenCalled();
    expect(audits[0]).toMatchObject({ action: "auth.sso_refused", metadata: { code: "identity_error" } });
  });

  it("mints the session for the bound user's Orbit email, refreshing only org claims", async () => {
    const bound = candidate({ boundSub: SUB, email: "old@example.com", userId: "bound-user" });
    const { deps: d } = deps({
      findCandidates: vi.fn(async () => ({ bound: [bound], byEmail: [] })),
      mintSession: vi.fn(async () => ({ userId: "bound-user" })),
    });
    const outcome = await ssoSignIn(TICKET, d);
    expect(outcome).toMatchObject({ ok: true, userId: "bound-user", method: "existing_link" });
    expect(d.mintSession).toHaveBeenCalledWith("old@example.com");
    expect(d.secureAccount).not.toHaveBeenCalled();
    const patch = (d.updateAppMetadata as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(patch).not.toHaveProperty("accounts_sub");
    expect(patch).toMatchObject({ accounts_org_id: ORG });
  });

  it("refuses and audits when the policy says operator link, leaving any existing session alone", async () => {
    const admin = candidate({ isSuperAdmin: true });
    const { deps: d, audits } = deps({
      findCandidates: vi.fn(async () => ({ bound: [], byEmail: [admin] })),
    });
    const outcome = await ssoSignIn(TICKET, d);
    expect(outcome).toEqual({ ok: false, errorParam: "sso_operator_link_required" });
    // No session was minted by this request, so none is dropped.
    expect(d.signOut).not.toHaveBeenCalled();
    expect(d.mintSession).not.toHaveBeenCalled();
    expect(d.updateAppMetadata).not.toHaveBeenCalled();
    expect(audits).toEqual([
      expect.objectContaining({
        action: "auth.sso_refused",
        userId: "orbit-user-1",
        sub: SUB,
        metadata: expect.objectContaining({ code: "operator_link_required", reason: "super admin" }),
      }),
    ]);
  });

  it("maps redeem failures to fixed codes, logs them, and neither stores nor signs out", async () => {
    const cases = [
      ["ticket_rejected", "sso_failed"],
      ["account_disabled", "sso_account_disabled"],
      ["accounts_unavailable", "sso_unavailable"],
      ["not_configured", "sso_unavailable"],
    ] as const;
    for (const [code, param] of cases) {
      const { deps: d, audits } = deps({
        redeem: vi.fn(async (): Promise<RedeemResult> => ({ ok: false, code })),
      });
      expect(await ssoSignIn(TICKET, d)).toEqual({ ok: false, errorParam: param });
      expect(d.findCandidates).not.toHaveBeenCalled();
      expect(audits).toEqual([]);
      expect(d.signOut).not.toHaveBeenCalled();
      expect(d.log).toHaveBeenCalledWith(expect.stringContaining(code));
    }
  });

  it("refuses, and drops the session it minted, when that session belongs to someone else", async () => {
    const { deps: d, audits } = deps({
      findCandidates: vi.fn(async () => ({ bound: [], byEmail: [candidate()] })),
      mintSession: vi.fn(async () => ({ userId: "somebody-else" })),
    });
    expect(await ssoSignIn(TICKET, d)).toEqual({ ok: false, errorParam: "sso_failed" });
    expect(d.signOut).toHaveBeenCalled();
    expect(audits[0]).toMatchObject({ action: "auth.sso_refused", metadata: { code: "identity_error" } });
    expect(d.activateInvites).not.toHaveBeenCalled();
  });

  it("fails closed when the user lookup fails", async () => {
    const { deps: d } = deps({ findCandidates: vi.fn(async () => ({ error: "scan failed" })) });
    expect(await ssoSignIn(TICKET, d)).toEqual({ ok: false, errorParam: "sso_failed" });
    expect(d.createUser).not.toHaveBeenCalled();
  });

  it("compat mode: creates nobody and links nothing for an email Accounts did not vouch for", async () => {
    const { deps: d, audits } = deps({
      redeem: vi.fn(async (): Promise<RedeemResult> => ({ ok: true, claims: claims({ emailState: "unknown" }) })),
      findCandidates: vi.fn(async () => ({ bound: [], byEmail: [candidate()] })),
    });
    expect(await ssoSignIn(TICKET, d)).toEqual({ ok: false, errorParam: "sso_upgrade_pending" });
    expect(d.createUser).not.toHaveBeenCalled();
    expect(d.mintSession).not.toHaveBeenCalled();
    expect(audits[0]).toMatchObject({
      action: "auth.sso_refused",
      metadata: expect.objectContaining({ code: "accounts_outdated", compat_mode: true }),
    });
  });

  it("compat mode: an existing link signs in, without activating invitations", async () => {
    const bound = candidate({ boundSub: SUB, userId: "bound-user" });
    const { deps: d } = deps({
      redeem: vi.fn(async (): Promise<RedeemResult> => ({ ok: true, claims: claims({ emailState: "unknown" }) })),
      findCandidates: vi.fn(async () => ({ bound: [bound], byEmail: [] })),
      mintSession: vi.fn(async () => ({ userId: "bound-user" })),
    });
    expect(await ssoSignIn(TICKET, d)).toMatchObject({ ok: true, method: "existing_link" });
    expect(d.activateInvites).toHaveBeenCalledWith(expect.objectContaining({ emailVerified: false }));
  });

  it("refuses an explicitly unverified email without creating anyone", async () => {
    const { deps: d } = deps({
      redeem: vi.fn(async (): Promise<RedeemResult> => ({ ok: true, claims: claims({ emailState: "unverified" }) })),
    });
    expect(await ssoSignIn(TICKET, d)).toEqual({ ok: false, errorParam: "sso_email_unverified" });
    expect(d.createUser).not.toHaveBeenCalled();
  });

  it("never puts upstream or internal text in the browser-facing outcome", async () => {
    const { deps: d } = deps({
      createUser: vi.fn(async () => ({ error: "duplicate key value violates unique constraint" })),
    });
    const outcome = await ssoSignIn(TICKET, d);
    expect(outcome).toEqual({ ok: false, errorParam: "sso_failed" });
  });
});
