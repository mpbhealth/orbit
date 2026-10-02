import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { WorkspaceRole } from "@/lib/utils/permissions";
import { escapeLikePattern, normalizeEmail, sameEmail } from "./email";

/**
 * Turn pending Orbit workspace invitations into memberships when the invited
 * person signs in through ARYX Accounts.
 *
 * An invitation is addressed to an email, so it only activates when:
 *   - Accounts has verified that email (the caller checks `emailVerified`);
 *   - the invitation email equals it exactly (no `ilike` wildcard match);
 *   - the workspace is linked to the Accounts org the ticket was minted for;
 *   - the invitation has not expired.
 * An existing membership is never changed: a deactivated (or otherwise
 * non-active) membership stays as it is — sign-in never re-activates anyone —
 * and an active one keeps its role.
 */

export type PendingInvitation = {
  id: string;
  workspace_id: string;
  email: string;
  role: string;
  expires_at: string;
};

export interface InviteStore {
  /** Pending invitations whose email may match (a narrowing query; re-checked). */
  listPendingInvitations(email: string): Promise<PendingInvitation[]>;
  workspaceAccountsOrg(workspaceId: string): Promise<string | null>;
  membershipStatus(workspaceId: string, userId: string): Promise<string | null>;
  /** Insert only. `conflict` when a membership row already exists. */
  insertMembership(row: {
    workspace_id: string;
    user_id: string;
    role: WorkspaceRole;
  }): Promise<{ ok: true } | { ok: false; conflict: boolean }>;
  markInvitation(
    id: string,
    patch:
      | { status: "expired" }
      | { status: "accepted"; accepted_at: string; accepted_user_id: string }
  ): Promise<void>;
}

export type ActivationSkip = { invitationId: string; reason: string };

const INVITE_ROLES: readonly WorkspaceRole[] = ["admin", "member", "viewer"];

export async function activatePendingInvites(
  store: InviteStore,
  input: {
    email: string;
    emailVerified: boolean;
    userId: string;
    accountsOrgId: string;
    now?: number;
  }
): Promise<{ workspaceIds: string[]; skipped: ActivationSkip[] }> {
  const workspaceIds: string[] = [];
  const skipped: ActivationSkip[] = [];
  const email = normalizeEmail(input.email);
  if (!input.emailVerified || !email || !input.accountsOrgId) {
    return { workspaceIds, skipped };
  }
  const now = input.now ?? Date.now();

  const invitations = (await store.listPendingInvitations(email)).filter((row) =>
    sameEmail(row.email, email)
  );

  for (const invitation of invitations) {
    if (!(new Date(invitation.expires_at).getTime() > now)) {
      await store.markInvitation(invitation.id, { status: "expired" });
      skipped.push({ invitationId: invitation.id, reason: "expired" });
      continue;
    }

    const orgId = await store.workspaceAccountsOrg(invitation.workspace_id);
    if (!orgId || orgId !== input.accountsOrgId) {
      skipped.push({ invitationId: invitation.id, reason: "workspace not linked to this accounts org" });
      continue;
    }

    // Owner is never granted by invitation; anything unexpected becomes member.
    const role = (INVITE_ROLES as readonly string[]).includes(invitation.role)
      ? (invitation.role as WorkspaceRole)
      : "member";

    const status = await store.membershipStatus(invitation.workspace_id, input.userId);
    if (status && status !== "active") {
      skipped.push({ invitationId: invitation.id, reason: `membership ${status}` });
      continue;
    }

    if (!status) {
      const inserted = await store.insertMembership({
        workspace_id: invitation.workspace_id,
        user_id: input.userId,
        role,
      });
      if (!inserted.ok) {
        skipped.push({
          invitationId: invitation.id,
          reason: inserted.conflict ? "membership appeared concurrently" : "membership insert failed",
        });
        continue;
      }
    }

    await store.markInvitation(invitation.id, {
      status: "accepted",
      accepted_at: new Date(now).toISOString(),
      accepted_user_id: input.userId,
    });
    workspaceIds.push(invitation.workspace_id);
  }

  return { workspaceIds, skipped };
}

/** InviteStore over Orbit's own database, with Orbit's service-role client. */
export function supabaseInviteStore(admin: SupabaseClient<Database>): InviteStore {
  return {
    async listPendingInvitations(email) {
      const { data, error } = await admin
        .from("workspace_invitations")
        .select("id, workspace_id, email, role, expires_at")
        .eq("status", "pending")
        .ilike("email", escapeLikePattern(email))
        .limit(200);
      if (error) {
        console.error("accounts sso: list pending invitations failed");
        return [];
      }
      return (data || []) as PendingInvitation[];
    },
    async workspaceAccountsOrg(workspaceId) {
      const { data } = await admin
        .from("workspaces")
        .select("accounts_org_id")
        .eq("id", workspaceId)
        .maybeSingle();
      return data?.accounts_org_id ?? null;
    },
    async membershipStatus(workspaceId, userId) {
      const { data } = await admin
        .from("workspace_memberships")
        .select("status")
        .eq("workspace_id", workspaceId)
        .eq("user_id", userId)
        .maybeSingle();
      return data?.status ?? null;
    },
    async insertMembership(row) {
      const { error } = await admin
        .from("workspace_memberships")
        .insert({ ...row, status: "active" });
      if (!error) return { ok: true };
      if (error.code !== "23505") console.error("accounts sso: membership insert failed");
      return { ok: false, conflict: error.code === "23505" };
    },
    async markInvitation(id, patch) {
      const { error } = await admin
        .from("workspace_invitations")
        .update(patch)
        .eq("id", id)
        .eq("status", "pending");
      if (error) console.error("accounts sso: invitation update failed");
    },
  };
}
