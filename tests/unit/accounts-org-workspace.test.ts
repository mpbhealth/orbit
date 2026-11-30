import { describe, expect, it } from "vitest";
import {
  decideOrgWorkspaceJoin,
  joinAccountsOrgWorkspace,
  type OrgWorkspaceStore,
} from "@/lib/accounts/org-workspace";

const ORG = "00000000-0000-4000-a000-000000000001";

function store(over: Partial<OrgWorkspaceStore> & { added?: string[] } = {}): OrgWorkspaceStore & { added: string[] } {
  const added: string[] = over.added ?? [];
  return {
    added,
    listLinkedWorkspaceIds: async () => ["team"],
    listMembershipWorkspaceIds: async () => [],
    addMember: async (workspaceId, userId) => {
      added.push(`${workspaceId}:${userId}`);
      return true;
    },
    ...over,
  };
}

describe("joining the organization's workspace on sign-in from Accounts", () => {
  it("adds a person with Orbit access and no workspace to the one linked workspace", async () => {
    const s = store();
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBe("team");
    expect(s.added).toEqual(["team:u1"]);
  });

  it("changes nothing for someone who already has a membership row there, active or not", async () => {
    const s = store({ listMembershipWorkspaceIds: async () => ["team"] });
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBeNull();
    expect(s.added).toEqual([]);
  });

  it("still adds someone whose only memberships are in other workspaces", async () => {
    const s = store({ listMembershipWorkspaceIds: async () => ["personal"] });
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBe("team");
  });

  it("adds nobody when no workspace is linked to the organization", async () => {
    const s = store({ listLinkedWorkspaceIds: async () => [] });
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBeNull();
    expect(s.added).toEqual([]);
  });

  it("adds nobody when several workspaces are linked, because there is no one right answer", async () => {
    const s = store({ listLinkedWorkspaceIds: async () => ["team", "second"] });
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBeNull();
    expect(s.added).toEqual([]);
  });

  it("adds nobody when the ticket carries no organization", async () => {
    const s = store();
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: null })).toBeNull();
    expect(s.added).toEqual([]);
  });

  it("adds nobody, and does not throw, when a lookup fails", async () => {
    const s = store({
      listMembershipWorkspaceIds: async () => {
        throw new Error("membership lookup failed");
      },
    });
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBeNull();
    expect(s.added).toEqual([]);
  });

  it("reports no join when the insert is refused", async () => {
    const s = store({ addMember: async () => false });
    expect(await joinAccountsOrgWorkspace(s, { userId: "u1", accountsOrgId: ORG })).toBeNull();
  });

  it("names why it did not join", () => {
    expect(decideOrgWorkspaceJoin({ accountsOrgId: ORG, linkedWorkspaceIds: ["team", "team"], membershipWorkspaceIds: [] })).toEqual({ join: "team" });
    expect(decideOrgWorkspaceJoin({ accountsOrgId: ORG, linkedWorkspaceIds: [], membershipWorkspaceIds: [] })).toEqual({ join: null, reason: "no_linked_workspace" });
    expect(decideOrgWorkspaceJoin({ accountsOrgId: ORG, linkedWorkspaceIds: ["a", "b"], membershipWorkspaceIds: [] })).toEqual({ join: null, reason: "several_linked_workspaces" });
    expect(decideOrgWorkspaceJoin({ accountsOrgId: ORG, linkedWorkspaceIds: ["a"], membershipWorkspaceIds: ["a"] })).toEqual({ join: null, reason: "has_membership" });
    expect(decideOrgWorkspaceJoin({ accountsOrgId: "", linkedWorkspaceIds: ["a"], membershipWorkspaceIds: [] })).toEqual({ join: null, reason: "no_org" });
  });
});
