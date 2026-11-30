import { describe, expect, it } from "vitest";
import {
  activatePendingInvites,
  type InviteStore,
  type PendingInvitation,
} from "@/lib/accounts/activate";
import { escapeLikePattern } from "@/lib/accounts/email";

const ORG = "22222222-2222-4222-8222-222222222222";
const OTHER_ORG = "44444444-4444-4444-8444-444444444444";
const NOW = Date.parse("2026-10-02T12:00:00Z");
const FUTURE = "2026-10-10T00:00:00Z";

function memoryStore(init: {
  invitations: PendingInvitation[];
  workspaces: Record<string, string | null>;
  memberships?: Record<string, { status: string; role: string }>;
}) {
  const memberships = { ...(init.memberships ?? {}) };
  const marks: Record<string, string> = {};
  const inserted: { workspace_id: string; user_id: string; role: string }[] = [];
  const store: InviteStore = {
    async listPendingInvitations() {
      // Simulate an over-matching narrowing query: return everything pending.
      return init.invitations.filter((row) => !marks[row.id]);
    },
    async workspaceAccountsOrg(workspaceId) {
      return init.workspaces[workspaceId] ?? null;
    },
    async membershipStatus(workspaceId, userId) {
      return memberships[`${workspaceId}:${userId}`]?.status ?? null;
    },
    async insertMembership(row) {
      const key = `${row.workspace_id}:${row.user_id}`;
      if (memberships[key]) return { ok: false, conflict: true };
      memberships[key] = { status: "active", role: row.role };
      inserted.push(row);
      return { ok: true };
    },
    async markInvitation(id, patch) {
      marks[id] = patch.status;
    },
  };
  return { store, memberships, marks, inserted };
}

function invite(overrides: Partial<PendingInvitation> = {}): PendingInvitation {
  return {
    id: "inv-1",
    workspace_id: "ws-1",
    email: "Person@Example.com",
    role: "member",
    expires_at: FUTURE,
    ...overrides,
  };
}

const base = { email: "person@example.com", emailVerified: true, userId: "user-1", accountsOrgId: ORG, now: NOW };

describe("invitation activation on Accounts sign-in", () => {
  it("activates an exact, verified, same-org invitation", async () => {
    const { store, marks, inserted } = memoryStore({
      invitations: [invite({ role: "admin" })],
      workspaces: { "ws-1": ORG },
    });
    const result = await activatePendingInvites(store, base);
    expect(result.workspaceIds).toEqual(["ws-1"]);
    expect(inserted).toEqual([{ workspace_id: "ws-1", user_id: "user-1", role: "admin" }]);
    expect(marks["inv-1"]).toBe("accepted");
  });

  it("does nothing when Accounts has not verified the email", async () => {
    const { store, inserted } = memoryStore({ invitations: [invite()], workspaces: { "ws-1": ORG } });
    const result = await activatePendingInvites(store, { ...base, emailVerified: false });
    expect(result.workspaceIds).toEqual([]);
    expect(inserted).toEqual([]);
  });

  it("never matches by wildcard", async () => {
    const { store, inserted } = memoryStore({
      invitations: [invite({ email: "axb@example.com" }), invite({ id: "inv-2", email: "a%b@example.com" })],
      workspaces: { "ws-1": ORG },
    });
    const result = await activatePendingInvites(store, { ...base, email: "a_b@example.com" });
    expect(result.workspaceIds).toEqual([]);
    expect(inserted).toEqual([]);
    expect(escapeLikePattern("a_b%c\\d@x.com")).toBe("a\\_b\\%c\\\\d@x.com");
  });

  it("requires the workspace to be linked to the ticket's Accounts org", async () => {
    const { store, inserted } = memoryStore({
      invitations: [invite(), invite({ id: "inv-2", workspace_id: "ws-2" })],
      workspaces: { "ws-1": OTHER_ORG, "ws-2": null },
    });
    const result = await activatePendingInvites(store, base);
    expect(result.workspaceIds).toEqual([]);
    expect(result.skipped).toHaveLength(2);
    expect(inserted).toEqual([]);
  });

  it("never re-activates a deactivated membership", async () => {
    const { store, memberships, marks } = memoryStore({
      invitations: [invite({ role: "admin" })],
      workspaces: { "ws-1": ORG },
      memberships: { "ws-1:user-1": { status: "inactive", role: "member" } },
    });
    const result = await activatePendingInvites(store, base);
    expect(result.workspaceIds).toEqual([]);
    expect(memberships["ws-1:user-1"]).toEqual({ status: "inactive", role: "member" });
    expect(marks["inv-1"]).toBeUndefined();
  });

  it("keeps an active member's role and closes the invitation", async () => {
    const { store, memberships, marks, inserted } = memoryStore({
      invitations: [invite({ role: "admin" })],
      workspaces: { "ws-1": ORG },
      memberships: { "ws-1:user-1": { status: "active", role: "viewer" } },
    });
    const result = await activatePendingInvites(store, base);
    expect(result.workspaceIds).toEqual(["ws-1"]);
    expect(inserted).toEqual([]);
    expect(memberships["ws-1:user-1"].role).toBe("viewer");
    expect(marks["inv-1"]).toBe("accepted");
  });

  it("expires stale invitations and never grants owner", async () => {
    const { store, marks, inserted } = memoryStore({
      invitations: [
        invite({ expires_at: "2026-09-01T00:00:00Z" }),
        invite({ id: "inv-2", workspace_id: "ws-2", role: "owner" }),
      ],
      workspaces: { "ws-1": ORG, "ws-2": ORG },
    });
    await activatePendingInvites(store, base);
    expect(marks["inv-1"]).toBe("expired");
    expect(inserted).toEqual([{ workspace_id: "ws-2", user_id: "user-1", role: "member" }]);
  });
});
