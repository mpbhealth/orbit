/**
 * ARYX Accounts → Orbit sign-in, end to end, with every side effect injected
 * so each branch is unit-tested (tests/unit/accounts-sso-sign-in.test.ts).
 * The route handler (src/app/auth/sso/route.ts) only wires real clients in.
 *
 *   1. redeem the ticket through Accounts' public edge function (redeem.ts)
 *   2. find Orbit users bound to the Accounts subject or holding its email
 *   3. decide create / link / refuse (link-policy.ts)
 *   4. create the user (binding set at creation), if that was the decision
 *   5. mint an Orbit session for exactly the decided user, and check it is
 *   6. a NEW link to an existing account: reset its Orbit password and revoke
 *      every other session first, so whoever registered the address earlier
 *      keeps nothing; then record the binding + org claims in app_metadata
 *   7. activate pending workspace invitations (verified email only)
 *   8. audit the sign-in or the refusal
 *
 * Nothing touches the browser's existing Orbit session unless this request
 * minted a new one: a cross-site link with a junk ticket cannot sign anyone
 * out. The browser only ever sees a stable `?error=` code. Accounts' error
 * text and the policy's reasons go to the audit log and server logs only. A
 * ticket that never redeemed to an Accounts identity is logged, not stored, so
 * anonymous junk cannot fill audit_logs.
 */
import type { RedeemFailureCode, RedeemResult, RedeemedClaims } from "./redeem";
import {
  decideSsoLink,
  SSO_ERROR_PARAM,
  type LinkMethod,
  type OrbitCandidate,
  type RefusalCode,
} from "./link-policy";
import { accountsAppMetadataPatch } from "./session-org";

export type SsoAuditEvent = {
  action: "auth.sso_login" | "auth.sso_refused";
  /** The Orbit user signed in, or the account a refusal concerned (if any). */
  userId: string | null;
  /** The Accounts subject (a uuid). */
  sub: string;
  metadata: Record<string, unknown>;
};

export interface SsoSignInDeps {
  redeem(ticket: string): Promise<RedeemResult>;
  findCandidates(input: {
    sub: string;
    email: string;
  }): Promise<{ bound: OrbitCandidate[]; byEmail: OrbitCandidate[] } | { error: string }>;
  createUser(input: {
    email: string;
    fullName: string | null;
    appMetadata: Record<string, string | null>;
  }): Promise<{ userId: string } | { error: string }>;
  updateAppMetadata(userId: string, patch: Record<string, string | null>): Promise<{ error?: string }>;
  /** Mint a session for this email; returns the user the session belongs to. */
  mintSession(email: string): Promise<{ userId: string } | { error: string }>;
  /**
   * After a session was minted for `userId`: replace its Orbit password with a
   * random one and revoke every session except the one just minted.
   */
  secureAccount(userId: string): Promise<{ error?: string }>;
  /** Drop the session this request minted. Only called after `mintSession`. */
  signOut(): Promise<void>;
  activateInvites(input: {
    email: string;
    emailVerified: boolean;
    userId: string;
    accountsOrgId: string;
  }): Promise<{ workspaceIds: string[]; skipped?: unknown[] }>;
  audit(event: SsoAuditEvent): Promise<void>;
  /** Server log for refusals that never reached an Accounts identity. */
  log?(message: string): void;
}

export type SsoSignInOutcome =
  | { ok: true; userId: string; method: LinkMethod; workspaceIds: string[] }
  | { ok: false; errorParam: string };

const REDEEM_ERROR_PARAM: Record<RedeemFailureCode, string> = {
  ticket_rejected: "sso_failed",
  account_disabled: "sso_account_disabled",
  accounts_unavailable: "sso_unavailable",
  not_configured: "sso_unavailable",
};

function claimsMetadata(claims: RedeemedClaims): Record<string, unknown> {
  return {
    accounts_org_id: claims.org_id,
    accounts_member_role: claims.member_role,
    email_state: claims.emailState,
    compat_mode: claims.emailState === "unknown",
  };
}

export async function ssoSignIn(ticket: string, deps: SsoSignInDeps): Promise<SsoSignInOutcome> {
  let sessionMinted = false;

  const refuseAfterRedeem = async (
    claims: RedeemedClaims,
    code: RefusalCode,
    reason: string,
    userId: string | null = null
  ): Promise<SsoSignInOutcome> => {
    // Only a session this request created is dropped; an unrelated existing
    // Orbit session is left alone.
    if (sessionMinted) await deps.signOut();
    await deps.audit({
      action: "auth.sso_refused",
      userId,
      sub: claims.sub,
      metadata: { code, reason, ...claimsMetadata(claims) },
    });
    return { ok: false, errorParam: SSO_ERROR_PARAM[code] };
  };

  // 1. Redeem.
  const redeemed = await deps.redeem(ticket);
  if (!redeemed.ok) {
    (deps.log ?? console.error)(
      `accounts sso: refused before identity (${redeemed.code}${
        redeemed.status ? `, upstream ${redeemed.status}` : ""
      })`
    );
    return { ok: false, errorParam: REDEEM_ERROR_PARAM[redeemed.code] };
  }
  const claims = redeemed.claims;

  // 2. Candidates.
  const found = await deps.findCandidates({ sub: claims.sub, email: claims.email });
  if ("error" in found) {
    return refuseAfterRedeem(claims, "identity_error", found.error);
  }

  // 3. Decide.
  const decision = decideSsoLink({
    sub: claims.sub,
    email: claims.email,
    emailState: claims.emailState,
    orgId: claims.org_id,
    bound: found.bound,
    byEmail: found.byEmail,
  });
  if (decision.kind === "refuse") {
    return refuseAfterRedeem(claims, decision.code, decision.reason, decision.userId ?? null);
  }

  // 4. Create (binding and org claims written at creation).
  let userId: string;
  let sessionEmail: string;
  if (decision.kind === "create") {
    const created = await deps.createUser({
      email: claims.email,
      fullName: claims.full_name,
      appMetadata: accountsAppMetadataPatch(claims, { method: "created" }),
    });
    if ("error" in created) {
      return refuseAfterRedeem(claims, "identity_error", `create user failed: ${created.error}`);
    }
    userId = created.userId;
    sessionEmail = claims.email;
  } else {
    userId = decision.userId;
    const candidate = [...found.bound, ...found.byEmail].find((c) => c.userId === userId);
    if (!candidate?.email) {
      return refuseAfterRedeem(claims, "identity_error", "linked user has no sign-in email", userId);
    }
    sessionEmail = candidate.email;
  }

  // 5. Session, for exactly the decided user.
  const session = await deps.mintSession(sessionEmail);
  if ("error" in session) {
    return refuseAfterRedeem(claims, "identity_error", `session failed: ${session.error}`, userId);
  }
  sessionMinted = true;
  if (session.userId !== userId) {
    return refuseAfterRedeem(claims, "identity_error", "session minted for a different user", userId);
  }

  // 6. A new link: lock out whoever held the account before, then bind.
  let bindingPersisted = true;
  if (decision.kind === "link") {
    if (decision.secureAccount) {
      const secured = await deps.secureAccount(userId);
      if (secured.error) {
        return refuseAfterRedeem(
          claims,
          "identity_error",
          `securing the linked account failed: ${secured.error}`,
          userId
        );
      }
    }
    const patch = accountsAppMetadataPatch(
      claims,
      decision.persistBinding ? { method: decision.method } : null
    );
    const updated = await deps.updateAppMetadata(userId, patch);
    if (updated.error) {
      // The decision stands; an unstored binding is simply re-evaluated (and
      // the account re-secured) next time.
      bindingPersisted = false;
      console.error("accounts sso: app_metadata update failed");
    }
  }

  // 7. Invitations: only for an email Accounts has verified.
  let workspaceIds: string[] = [];
  let skippedInvites = 0;
  try {
    const activated = await deps.activateInvites({
      email: claims.email,
      emailVerified: claims.emailState === "verified",
      userId,
      accountsOrgId: claims.org_id,
    });
    workspaceIds = activated.workspaceIds;
    skippedInvites = activated.skipped?.length ?? 0;
  } catch {
    console.error("accounts sso: invitation activation failed");
  }

  // 8. Audit.
  await deps.audit({
    action: "auth.sso_login",
    userId,
    sub: claims.sub,
    metadata: {
      link_method: decision.method,
      binding_persisted: bindingPersisted,
      account_secured: decision.kind === "link" && decision.secureAccount,
      activated_workspaces: workspaceIds,
      skipped_invitations: skippedInvites,
      ...claimsMetadata(claims),
    },
  });

  return { ok: true, userId, method: decision.method, workspaceIds };
}
