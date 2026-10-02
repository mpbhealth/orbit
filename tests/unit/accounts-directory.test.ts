import { describe, expect, it, vi } from "vitest";
import {
  findSsoUsers,
  loadCandidates,
  scanAuthUsers,
  toAuthUserRecord,
  type ListUsersPage,
} from "@/lib/accounts/orbit-directory";
import {
  accountsAppMetadataPatch,
  LINK_PROOF_MAX_AGE_MS,
  mayLinkWorkspaceToOrg,
  orgChoiceFromSessionOrg,
  sessionOrgFromAppMetadata,
  workspaceLinkBlocker,
} from "@/lib/accounts/session-org";

const SUB = "11111111-1111-4111-8111-111111111111";
const ORG = "22222222-2222-4222-8222-222222222222";

function pages(all: Record<string, unknown>[], perPage: number): ListUsersPage {
  return vi.fn(async (page: number) => ({
    users: all.slice((page - 1) * perPage, page * perPage) as never,
    error: null,
  }));
}

describe("auth user scan", () => {
  it("reads every page, not just the first", async () => {
    const all = Array.from({ length: 7 }, (_, i) => ({ id: `u${i}`, email: `u${i}@example.com` }));
    const listPage = pages(all, 3);
    const result = await scanAuthUsers(listPage, (u) => u.email === "u6@example.com", { perPage: 3 });
    expect(result).toEqual({ users: [expect.objectContaining({ id: "u6" })] });
    expect(listPage).toHaveBeenCalledTimes(3);
  });

  it("fails closed on an error or an unfinished scan", async () => {
    const failing: ListUsersPage = async () => ({ users: [], error: { message: "boom" } });
    expect(await scanAuthUsers(failing, () => true)).toEqual({ error: "auth user scan failed" });

    const endless: ListUsersPage = async () => ({
      users: [{ id: "x", email: "x@example.com" }, { id: "y", email: "y@example.com" }],
      error: null,
    });
    expect(await scanAuthUsers(endless, () => false, { perPage: 2, maxPages: 3 })).toEqual({
      error: "auth user scan exceeded its page limit",
    });
  });

  it("separates the subject's bound user from exact email matches", async () => {
    const all = [
      { id: "bound", email: "old@example.com", app_metadata: { accounts_sub: SUB } },
      { id: "match", email: "Person@Example.com", app_metadata: {} },
      { id: "wild", email: "pxrson@example.com", app_metadata: {} },
      // user_metadata is self-writable: it never makes a user "bound".
      { id: "forged", email: "evil@example.com", user_metadata: { accounts_sub: SUB } },
    ];
    const result = await findSsoUsers(pages(all, 1000), { sub: SUB, email: "person@example.com" });
    if ("error" in result) throw new Error(result.error);
    expect(result.bound.map((u) => u.id)).toEqual(["bound"]);
    expect(result.byEmail.map((u) => u.id)).toEqual(["match"]);
  });
});

describe("candidate details", () => {
  it("records whether the Orbit account ever confirmed its email", () => {
    expect(toAuthUserRecord({ id: "a", email_confirmed_at: "2026-01-01T00:00:00Z" }).emailConfirmedAt).toBe(
      "2026-01-01T00:00:00Z"
    );
    expect(toAuthUserRecord({ id: "a", email_confirmed_at: null }).emailConfirmedAt).toBeNull();
    expect(toAuthUserRecord({ id: "a" }).emailConfirmedAt).toBeNull();
  });

  type Rows = Record<string, Record<string, unknown>[]>;
  function fakeAdmin(rows: Rows, failing: string[] = []) {
    return {
      from(table: string) {
        return {
          select() {
            return {
              async in(column: string, values: string[]) {
                if (failing.includes(table)) return { data: null, error: { message: "boom" } };
                return {
                  data: (rows[table] || []).filter((row) => values.includes(row[column] as string)),
                  error: null,
                };
              },
            };
          },
        };
      },
    } as never;
  }

  const user = toAuthUserRecord({
    id: "u1",
    email: "person@example.com",
    email_confirmed_at: "2026-01-01T00:00:00Z",
  });

  it("counts board-guest access with the board's workspace org", async () => {
    const admin = fakeAdmin({
      profiles: [{ id: "u1", is_super_admin: false }],
      workspace_memberships: [],
      board_guests: [{ board_id: "b1", user_id: "u1" }],
      boards: [{ id: "b1", workspace_id: "ws-p" }],
      workspaces: [{ id: "ws-p", accounts_org_id: "org-p" }],
    });
    const result = await loadCandidates(admin, [user]);
    expect(result).toEqual([
      expect.objectContaining({
        userId: "u1",
        emailConfirmed: true,
        memberships: [],
        guestAccess: [{ boardId: "b1", workspaceId: "ws-p", accountsOrgId: "org-p" }],
      }),
    ]);
  });

  it("fails closed when the board-guest read fails", async () => {
    const admin = fakeAdmin({ profiles: [], workspace_memberships: [] }, ["board_guests"]);
    expect(await loadCandidates(admin, [user])).toEqual({ error: "candidate lookup failed" });
  });
});

describe("Accounts org from the signed-in user's app_metadata", () => {
  const NOW = Date.parse("2026-10-02T12:00:00Z");
  const claims = { sub: SUB, org_id: ORG, org_name: "Org", org_slug: "org", member_role: "admin" };

  it("round-trips the claims an Accounts sign-in records", () => {
    const meta = accountsAppMetadataPatch(claims, { method: "created" }, NOW);
    expect(meta).toMatchObject({
      accounts_sub: SUB,
      accounts_link_method: "created",
      accounts_org_id: ORG,
      accounts_signed_in_at: new Date(NOW).toISOString(),
    });
    expect(sessionOrgFromAppMetadata(meta)).toEqual({
      orgId: ORG,
      orgName: "Org",
      orgSlug: "org",
      memberRole: "admin",
      signedInAt: NOW,
    });
    expect(accountsAppMetadataPatch(claims)).not.toHaveProperty("accounts_sub");
  });

  it("ignores org claims without a bound Accounts identity", () => {
    expect(sessionOrgFromAppMetadata({ accounts_org_id: ORG })).toBeNull();
    expect(sessionOrgFromAppMetadata({ accounts_sub: SUB, accounts_org_id: "nope" })).toBeNull();
    expect(sessionOrgFromAppMetadata(null)).toBeNull();
  });

  it("lets a workspace link only to that org, recently, as its owner or admin", () => {
    const org = sessionOrgFromAppMetadata(accountsAppMetadataPatch(claims, { method: "created" }, NOW));
    expect(mayLinkWorkspaceToOrg(org, ORG, NOW)).toBe(true);
    expect(mayLinkWorkspaceToOrg(org, ORG.toUpperCase(), NOW)).toBe(true);
    expect(mayLinkWorkspaceToOrg(org, "44444444-4444-4444-8444-444444444444", NOW)).toBe(false);
    expect(mayLinkWorkspaceToOrg(null, ORG, NOW)).toBe(false);
    expect(orgChoiceFromSessionOrg(org, NOW)).toEqual([{ accounts_org_id: ORG, name: "Org", slug: "org" }]);
    expect(orgChoiceFromSessionOrg(null, NOW)).toEqual([]);
  });

  it("refuses a stale, undated or future-dated sign-in as proof", () => {
    const org = sessionOrgFromAppMetadata(accountsAppMetadataPatch(claims, { method: "created" }, NOW));
    const later = NOW + LINK_PROOF_MAX_AGE_MS + 1;
    expect(workspaceLinkBlocker(org, later)).toBe("stale");
    expect(mayLinkWorkspaceToOrg(org, ORG, later)).toBe(false);
    expect(orgChoiceFromSessionOrg(org, later)).toEqual([]);
    expect(workspaceLinkBlocker(org, NOW - 60 * 60 * 1000)).toBe("stale");

    const undated = sessionOrgFromAppMetadata({ accounts_sub: SUB, accounts_org_id: ORG, accounts_member_role: "owner" });
    expect(workspaceLinkBlocker(undated, NOW)).toBe("stale");
  });

  it("refuses an Accounts member who is not an org owner or admin", () => {
    const member = sessionOrgFromAppMetadata(
      accountsAppMetadataPatch({ ...claims, member_role: "member" }, { method: "created" }, NOW)
    );
    expect(workspaceLinkBlocker(member, NOW)).toBe("not_org_admin");
    expect(mayLinkWorkspaceToOrg(member, ORG, NOW)).toBe(false);
    const owner = sessionOrgFromAppMetadata(
      accountsAppMetadataPatch({ ...claims, member_role: "owner" }, { method: "created" }, NOW)
    );
    expect(mayLinkWorkspaceToOrg(owner, ORG, NOW)).toBe(true);
  });
});
