/**
 * When an ARYX Accounts login may sign in as an Orbit user.
 *
 * A link is permanent: whoever holds the Accounts login signs in as that Orbit
 * user from then on. The binding is `app_metadata.accounts_sub` on the Orbit
 * auth user — app_metadata is writable only with Orbit's service role, unlike
 * user_metadata, which every signed-in user can rewrite for themselves (and
 * set at sign-up). user_metadata therefore never creates or proves a link.
 *
 * Same policy as ARYX CRM and AdvisorIQ. An existing Orbit account is linked
 * automatically only when nothing can go wrong:
 *   - Accounts has verified the email (`email_verified: true`), and it equals
 *     the Orbit sign-in email exactly (trim + ASCII lower-case, ASCII only;
 *     never a pattern match);
 *   - exactly one Orbit account carries that email;
 *   - that Orbit account confirmed its own email (an unconfirmed sign-up proves
 *     nothing about who registered it);
 *   - it is not elevated (super admin, or owner/admin of any workspace), is
 *     active (not banned, no deactivated membership), is not bound to another
 *     Accounts identity, and has no access — membership or board-guest — to a
 *     workspace outside the Accounts org being signed into.
 * A new auto-link also resets the account's Orbit password and revokes its
 * other sessions (`secureAccount`), so whoever registered the address earlier
 * keeps nothing. Everyone else gets `operator_link_required` (README, "ARYX
 * Accounts sign-in").
 *
 * An existing link is `app_metadata.accounts_sub` equal to the ticket's
 * subject (made by this code or by an operator). The subject, not the email,
 * is the identity, so it keeps working whatever the email says.
 *
 * Compat mode. An Accounts deployment older than 2026-10-02 does not say
 * whether the email is verified (`unknown`). Then existing links still work,
 * but nothing new is made: no existing account is linked and no Orbit user is
 * created for an address Accounts has not vouched for. An explicitly
 * unverified email never creates or links anything either.
 *
 * Pure: no Next, Supabase or env access.
 */
import type { EmailState } from "./redeem";
import { isAsciiEmail, sameEmail } from "./email";

export const ELEVATED_WORKSPACE_ROLES = ["owner", "admin"] as const;

export type CandidateMembership = {
  workspaceId: string;
  role: string;
  status: string;
  /** workspaces.accounts_org_id; null when the workspace is not mapped. */
  accountsOrgId: string | null;
};

/** A board_guests row for this user: access to one board of a workspace. */
export type CandidateGuestAccess = {
  boardId: string;
  workspaceId: string | null;
  /** The board's workspace's accounts_org_id; null when not mapped. */
  accountsOrgId: string | null;
};

/** What the policy needs to know about one Orbit auth user. */
export type OrbitCandidate = {
  userId: string;
  /** auth.users email: the address an Orbit session is minted for. */
  email: string | null;
  /** auth.users email_confirmed_at is set: the Orbit account proved the mailbox. */
  emailConfirmed: boolean;
  /** auth.users banned_until (ISO), if any. */
  bannedUntil: string | null;
  /** auth.users deleted_at (ISO), if any. */
  deletedAt: string | null;
  /** app_metadata.accounts_sub — service-role written, trusted. */
  boundSub: string | null;
  /**
   * user_metadata.accounts_sub — self-writable, NEVER a reason to link. It is
   * only ever a reason to refuse (it names a different Accounts identity).
   */
  legacySub: string | null;
  isSuperAdmin: boolean;
  memberships: CandidateMembership[];
  guestAccess: CandidateGuestAccess[];
};

export type LinkMethod = "existing_link" | "verified_email_single_org" | "created";

export type RefusalCode =
  | "email_unverified"
  | "accounts_outdated"
  | "operator_link_required"
  | "account_disabled"
  | "identity_error";

/** `reason` is for logs and audit only and never reaches the browser. */
export type LinkRefusal = { kind: "refuse"; code: RefusalCode; reason: string; userId?: string };

export type LinkDecision =
  | { kind: "create"; method: "created" }
  | {
      kind: "link";
      userId: string;
      method: Exclude<LinkMethod, "created">;
      /** Write `app_metadata.accounts_sub` (a new link). */
      persistBinding: boolean;
      /** Reset the Orbit password and revoke other sessions before binding. */
      secureAccount: boolean;
    }
  | LinkRefusal;

export type LinkInput = {
  sub: string;
  email: string;
  emailState: EmailState;
  /** The Accounts org the ticket was minted for. */
  orgId: string;
  /** Orbit users whose app_metadata.accounts_sub equals `sub`. */
  bound: OrbitCandidate[];
  /** Orbit users whose sign-in email equals the ticket email exactly. */
  byEmail: OrbitCandidate[];
  now?: number;
};

function refuse(code: RefusalCode, reason: string, userId?: string): LinkRefusal {
  return { kind: "refuse", code, reason, userId };
}

export function isDisabled(candidate: OrbitCandidate, now = Date.now()): boolean {
  if (candidate.deletedAt) return true;
  if (!candidate.bannedUntil) return false;
  const until = Date.parse(candidate.bannedUntil);
  // An unparseable ban timestamp is treated as a ban: fail closed.
  return Number.isNaN(until) ? true : until > now;
}

/** Why this Orbit user may not be auto-linked by email, or null when it may. */
export function autoLinkBlocker(
  candidate: OrbitCandidate,
  input: { sub: string; email: string; orgId: string }
): string | null {
  if (!isAsciiEmail(input.email)) return "non-ascii email";
  if (!isAsciiEmail(candidate.email)) return "non-ascii orbit email";
  if (!sameEmail(candidate.email, input.email)) return "sign-in email differs";
  if (!candidate.emailConfirmed) return "orbit email never confirmed";
  if (candidate.boundSub && candidate.boundSub !== input.sub) {
    return "bound to another accounts identity";
  }
  if (candidate.legacySub && candidate.legacySub !== input.sub) {
    return "created for another accounts identity";
  }
  if (candidate.isSuperAdmin) return "super admin";
  if (
    candidate.memberships.some((m) =>
      (ELEVATED_WORKSPACE_ROLES as readonly string[]).includes(m.role)
    )
  ) {
    return "workspace owner or admin";
  }
  if (candidate.memberships.some((m) => m.status === "inactive")) {
    return "deactivated membership";
  }
  if (candidate.memberships.some((m) => m.accountsOrgId !== input.orgId)) {
    return "member of a workspace outside this accounts org";
  }
  if (candidate.guestAccess.some((g) => !g.workspaceId || g.accountsOrgId !== input.orgId)) {
    return "board guest outside this accounts org";
  }
  return null;
}

export function decideSsoLink(input: LinkInput): LinkDecision {
  const now = input.now ?? Date.now();

  // 1. A binding by subject is the identity, whatever the email says now.
  if (input.bound.length > 1) {
    return refuse("identity_error", "more than one orbit user bound to this accounts identity");
  }
  const bound = input.bound[0];
  if (bound) {
    if (isDisabled(bound, now)) return refuse("account_disabled", "orbit user disabled", bound.userId);
    return {
      kind: "link",
      userId: bound.userId,
      method: "existing_link",
      persistBinding: false,
      secureAccount: false,
    };
  }

  // 2. Everything below makes a NEW link (or a new user) from the email.
  if (input.emailState === "unverified") {
    return refuse("email_unverified", "accounts reports the email unverified");
  }
  if (input.emailState !== "verified") {
    return refuse(
      "accounts_outdated",
      "accounts did not report email_verified (compat mode): existing links only"
    );
  }

  const matches = input.byEmail.filter((c) => sameEmail(c.email, input.email));
  if (matches.length > 1) {
    return refuse("operator_link_required", "more than one orbit account has this email");
  }
  const candidate = matches[0];
  if (!candidate) {
    if (!isAsciiEmail(input.email)) {
      return refuse("operator_link_required", "non-ascii email for a new orbit user");
    }
    return { kind: "create", method: "created" };
  }

  if (isDisabled(candidate, now)) {
    return refuse("account_disabled", "orbit user disabled", candidate.userId);
  }
  const blocker = autoLinkBlocker(candidate, input);
  if (blocker) return refuse("operator_link_required", blocker, candidate.userId);
  return {
    kind: "link",
    userId: candidate.userId,
    method: "verified_email_single_org",
    persistBinding: true,
    secureAccount: true,
  };
}

/** Browser-facing `?error=` code for each refusal. */
export const SSO_ERROR_PARAM: Record<RefusalCode, string> = {
  email_unverified: "sso_email_unverified",
  accounts_outdated: "sso_upgrade_pending",
  operator_link_required: "sso_operator_link_required",
  account_disabled: "sso_account_disabled",
  identity_error: "sso_failed",
};
