/**
 * The ARYX Accounts identity and org an Orbit user last signed in with,
 * mirrored into the Orbit auth user's app_metadata on every Accounts sign-in.
 *
 * app_metadata is writable only with Orbit's service role, so these values can
 * be trusted server-side (unlike user_metadata). Orbit uses the org claims to
 * let a workspace owner link a workspace to the Accounts org they opened Orbit
 * from — the replacement for listing every Accounts org with the retired
 * Accounts service-role key. That proof is only accepted while it is fresh
 * (LINK_PROOF_MAX_AGE_MS) and only from an Accounts owner or admin of the org.
 *
 * Pure: no Next, Supabase or env access.
 */
import type { RedeemedClaims } from "./redeem";
import type { LinkMethod } from "./link-policy";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AccountsSessionOrg = {
  orgId: string;
  orgName: string | null;
  orgSlug: string | null;
  memberRole: string | null;
  /** When the Accounts sign-in that recorded this org happened (ms), if known. */
  signedInAt: number | null;
};

/** How long an Accounts sign-in counts as proof of the org for linking a workspace. */
export const LINK_PROOF_MAX_AGE_MS = 60 * 60 * 1000;

/** Accounts org roles that may link an Orbit workspace to the org. */
const LINKING_ACCOUNTS_ROLES = new Set(["owner", "admin"]);

function text(value: unknown, max = 200): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

/** The app_metadata keys an Accounts sign-in writes (merged by GoTrue). */
export function accountsAppMetadataPatch(
  claims: Pick<RedeemedClaims, "sub" | "org_id" | "org_name" | "org_slug" | "member_role">,
  binding?: { method: LinkMethod } | null,
  now: number = Date.now()
): Record<string, string | null> {
  const patch: Record<string, string | null> = {
    accounts_org_id: claims.org_id,
    accounts_org_name: text(claims.org_name),
    accounts_org_slug: text(claims.org_slug, 100),
    accounts_member_role: text(claims.member_role, 40),
    accounts_signed_in_at: new Date(now).toISOString(),
  };
  if (binding) {
    patch.accounts_sub = claims.sub;
    patch.accounts_link_method = binding.method;
  }
  return patch;
}

/** app_metadata.accounts_sub when it is a well-formed subject, else null. */
export function boundAccountsSub(appMetadata: unknown): string | null {
  if (!appMetadata || typeof appMetadata !== "object") return null;
  const sub = (appMetadata as Record<string, unknown>).accounts_sub;
  return typeof sub === "string" && UUID.test(sub.trim()) ? sub.trim().toLowerCase() : null;
}

/** user_metadata.accounts_sub (legacy, self-writable hint), normalized. */
export function legacyAccountsSub(userMetadata: unknown): string | null {
  return boundAccountsSub(userMetadata);
}

/** An Accounts org a workspace admin may link a workspace to. */
export type AccountsOrgChoice = {
  accounts_org_id: string;
  name: string;
  slug: string | null;
};

export function orgChoiceFromSessionOrg(
  org: AccountsSessionOrg | null,
  now: number = Date.now()
): AccountsOrgChoice[] {
  if (!org || workspaceLinkBlocker(org, now) !== null) return [];
  return [{ accounts_org_id: org.orgId, name: org.orgName || "Your ARYX organization", slug: org.orgSlug }];
}

/** Why this session org may not be offered for linking a workspace, or null. */
export function workspaceLinkBlocker(
  org: AccountsSessionOrg | null,
  now: number = Date.now()
): "no_accounts_org" | "not_org_admin" | "stale" | null {
  if (!org) return "no_accounts_org";
  if (!org.memberRole || !LINKING_ACCOUNTS_ROLES.has(org.memberRole.toLowerCase())) {
    return "not_org_admin";
  }
  if (org.signedInAt === null) return "stale";
  const age = now - org.signedInAt;
  // A timestamp far in the future is as untrustworthy as an old one.
  if (!(age <= LINK_PROOF_MAX_AGE_MS) || age < -5 * 60 * 1000) return "stale";
  return null;
}

/**
 * A workspace may be linked only to the Accounts org its owner opened Orbit
 * from within the last hour, as an owner or admin of that org: the ticket
 * proved that membership and role, and Orbit cannot see any other org without
 * an Accounts service key.
 */
export function mayLinkWorkspaceToOrg(
  org: AccountsSessionOrg | null,
  orgId: string,
  now: number = Date.now()
): boolean {
  if (!org || workspaceLinkBlocker(org, now) !== null) return false;
  return UUID.test(orgId) && org.orgId === orgId.trim().toLowerCase();
}

/** The Accounts org this user last opened Orbit from, or null. */
export function sessionOrgFromAppMetadata(appMetadata: unknown): AccountsSessionOrg | null {
  if (!appMetadata || typeof appMetadata !== "object") return null;
  const meta = appMetadata as Record<string, unknown>;
  const orgId = typeof meta.accounts_org_id === "string" ? meta.accounts_org_id.trim() : "";
  if (!UUID.test(orgId)) return null;
  // Only an identity this sign-in path bound may stand for an Accounts org.
  if (!boundAccountsSub(meta)) return null;
  const signedInAt =
    typeof meta.accounts_signed_in_at === "string" ? Date.parse(meta.accounts_signed_in_at) : NaN;
  return {
    orgId: orgId.toLowerCase(),
    orgName: text(meta.accounts_org_name),
    orgSlug: text(meta.accounts_org_slug, 100),
    memberRole: text(meta.accounts_member_role, 40),
    signedInAt: Number.isNaN(signedInAt) ? null : signedInAt,
  };
}
