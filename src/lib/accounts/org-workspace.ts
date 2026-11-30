/**
 * A person ARYX Accounts lets into Orbit belongs in their organization's
 * workspace.
 *
 * Accounts mints an Orbit ticket only for an active member of the organization
 * who holds the Orbit grant (create_sso_ticket checks member_has_app), and the
 * ticket is redeemed for the app "orbit" only. A redeemed ticket for org X is
 * therefore Accounts' word that this person may use Orbit in org X.
 *
 * Invitations expire after 14 days. Before this, anyone who had not accepted
 * in time signed in from Accounts to the empty first-run page (2026-11-30:
 * 13 of the 21 people with Orbit access had no workspace).
 *
 * The join is made only when there is one right answer:
 *   - exactly one workspace is linked to the ticket's Accounts organization;
 *   - the person has no membership row there. An existing row is never
 *     changed: sign-in does not bring back someone an admin deactivated, and
 *     an active member keeps their role.
 * The person joins as a plain member. Admins promote from Workspace settings.
 */
export type OrgWorkspaceDecision =
  | { join: string }
  | {
      join: null;
      reason: "no_org" | "no_linked_workspace" | "several_linked_workspaces" | "has_membership";
    };

export function decideOrgWorkspaceJoin(input: {
  accountsOrgId: string | null | undefined;
  linkedWorkspaceIds: string[];
  membershipWorkspaceIds: string[];
}): OrgWorkspaceDecision {
  if (!input.accountsOrgId) return { join: null, reason: "no_org" };
  const linked = [...new Set(input.linkedWorkspaceIds)];
  if (linked.length === 0) return { join: null, reason: "no_linked_workspace" };
  if (linked.length > 1) return { join: null, reason: "several_linked_workspaces" };
  if (input.membershipWorkspaceIds.includes(linked[0])) return { join: null, reason: "has_membership" };
  return { join: linked[0] };
}

export interface OrgWorkspaceStore {
  /** Workspaces linked to this Accounts organization. */
  listLinkedWorkspaceIds(accountsOrgId: string): Promise<string[]>;
  /** Every workspace the person has a membership row in, whatever its status. */
  listMembershipWorkspaceIds(userId: string): Promise<string[]>;
  /** Insert only. Returns false when the row could not be written. */
  addMember(workspaceId: string, userId: string): Promise<boolean>;
}

/** The workspace the person was added to, or null when nothing was changed. */
export async function joinAccountsOrgWorkspace(
  store: OrgWorkspaceStore,
  input: { userId: string; accountsOrgId: string | null | undefined }
): Promise<string | null> {
  if (!input.accountsOrgId) return null;
  try {
    const [linkedWorkspaceIds, membershipWorkspaceIds] = await Promise.all([
      store.listLinkedWorkspaceIds(input.accountsOrgId),
      store.listMembershipWorkspaceIds(input.userId),
    ]);
    const decision = decideOrgWorkspaceJoin({
      accountsOrgId: input.accountsOrgId,
      linkedWorkspaceIds,
      membershipWorkspaceIds,
    });
    if (!decision.join) return null;
    return (await store.addMember(decision.join, input.userId)) ? decision.join : null;
  } catch {
    // A lookup that fails adds nobody. Sign-in itself still completes.
    return null;
  }
}
