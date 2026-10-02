import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { sameEmail } from "./email";
import type { OrbitCandidate } from "./link-policy";
import { boundAccountsSub, legacyAccountsSub } from "./session-org";

/**
 * Orbit-side lookups for an ARYX Accounts sign-in, with Orbit's OWN
 * service-role client (never an Accounts credential).
 *
 * GoTrue's admin API has no filter, so auth users are paged in full. Every
 * page is read — the old lookup stopped after the first 1000 users and could
 * miss a match — and the scan fails closed if it does not finish.
 */

const PER_PAGE = 1000;
const MAX_PAGES = 100;

export type AuthUserRecord = {
  id: string;
  email: string | null;
  /** auth.users email_confirmed_at, if the Orbit account ever confirmed its email. */
  emailConfirmedAt: string | null;
  bannedUntil: string | null;
  deletedAt: string | null;
  appMetadata: Record<string, unknown>;
  userMetadata: Record<string, unknown>;
};

type RawAuthUser = {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  banned_until?: string | null;
  deleted_at?: string | null;
  app_metadata?: unknown;
  user_metadata?: unknown;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function toAuthUserRecord(user: RawAuthUser): AuthUserRecord {
  return {
    id: user.id,
    email: typeof user.email === "string" ? user.email : null,
    emailConfirmedAt:
      typeof user.email_confirmed_at === "string" && user.email_confirmed_at.trim()
        ? user.email_confirmed_at
        : null,
    bannedUntil: typeof user.banned_until === "string" ? user.banned_until : null,
    deletedAt: typeof user.deleted_at === "string" && user.deleted_at ? user.deleted_at : null,
    appMetadata: asRecord(user.app_metadata),
    userMetadata: asRecord(user.user_metadata),
  };
}

export type ListUsersPage = (
  page: number,
  perPage: number
) => Promise<{ users: RawAuthUser[]; error: unknown }>;

/** Every auth user the predicate keeps, or an error when the scan is incomplete. */
export async function scanAuthUsers(
  listPage: ListUsersPage,
  keep: (user: AuthUserRecord) => boolean,
  opts: { perPage?: number; maxPages?: number } = {}
): Promise<{ users: AuthUserRecord[] } | { error: string }> {
  const perPage = opts.perPage ?? PER_PAGE;
  const maxPages = opts.maxPages ?? MAX_PAGES;
  const kept: AuthUserRecord[] = [];
  for (let page = 1; page <= maxPages; page++) {
    let result: { users: RawAuthUser[]; error: unknown };
    try {
      result = await listPage(page, perPage);
    } catch {
      return { error: "auth user scan threw" };
    }
    if (result.error) return { error: "auth user scan failed" };
    for (const raw of result.users) {
      const user = toAuthUserRecord(raw);
      if (keep(user)) kept.push(user);
    }
    if (result.users.length < perPage) return { users: kept };
  }
  return { error: "auth user scan exceeded its page limit" };
}

export function adminListUsersPage(admin: SupabaseClient<Database>): ListUsersPage {
  return async (page, perPage) => {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    return { users: (data?.users ?? []) as RawAuthUser[], error };
  };
}

/** Users bound to this Accounts subject, and users with exactly this email. */
export async function findSsoUsers(
  listPage: ListUsersPage,
  input: { sub: string; email: string }
): Promise<{ bound: AuthUserRecord[]; byEmail: AuthUserRecord[] } | { error: string }> {
  const scanned = await scanAuthUsers(
    listPage,
    (user) => boundAccountsSub(user.appMetadata) === input.sub || sameEmail(user.email, input.email)
  );
  if ("error" in scanned) return scanned;
  return {
    bound: scanned.users.filter((user) => boundAccountsSub(user.appMetadata) === input.sub),
    byEmail: scanned.users.filter(
      (user) => boundAccountsSub(user.appMetadata) !== input.sub && sameEmail(user.email, input.email)
    ),
  };
}

/**
 * Super-admin flag, every workspace membership and every board-guest row
 * (each with its workspace's Accounts org). A board guest can see a board in
 * another workspace, so guest access counts towards "outside this org" just
 * like a membership does. Any failed read fails the whole lookup closed.
 */
export async function loadCandidates(
  admin: SupabaseClient<Database>,
  users: AuthUserRecord[]
): Promise<OrbitCandidate[] | { error: string }> {
  if (users.length === 0) return [];
  const ids = users.map((user) => user.id);

  const [profiles, memberships, guests] = await Promise.all([
    admin.from("profiles").select("id, is_super_admin").in("id", ids),
    admin
      .from("workspace_memberships")
      .select("workspace_id, user_id, role, status")
      .in("user_id", ids),
    admin.from("board_guests").select("board_id, user_id").in("user_id", ids),
  ]);
  if (profiles.error || memberships.error || guests.error) {
    return { error: "candidate lookup failed" };
  }

  const boardIds = [...new Set((guests.data || []).map((g) => g.board_id))];
  const workspaceByBoard = new Map<string, string | null>();
  if (boardIds.length > 0) {
    const boards = await admin.from("boards").select("id, workspace_id").in("id", boardIds);
    if (boards.error) return { error: "board lookup failed" };
    for (const row of boards.data || []) workspaceByBoard.set(row.id, row.workspace_id ?? null);
  }

  const workspaceIds = [
    ...new Set([
      ...(memberships.data || []).map((m) => m.workspace_id),
      ...[...workspaceByBoard.values()].filter((id): id is string => Boolean(id)),
    ]),
  ];
  const orgByWorkspace = new Map<string, string | null>();
  if (workspaceIds.length > 0) {
    const workspaces = await admin
      .from("workspaces")
      .select("id, accounts_org_id")
      .in("id", workspaceIds);
    if (workspaces.error) return { error: "workspace lookup failed" };
    for (const row of workspaces.data || []) orgByWorkspace.set(row.id, row.accounts_org_id ?? null);
  }

  const superAdmins = new Set(
    (profiles.data || []).filter((row) => row.is_super_admin === true).map((row) => row.id)
  );

  return users.map((user) => ({
    userId: user.id,
    email: user.email,
    emailConfirmed: user.emailConfirmedAt !== null,
    bannedUntil: user.bannedUntil,
    deletedAt: user.deletedAt,
    boundSub: boundAccountsSub(user.appMetadata),
    legacySub: legacyAccountsSub(user.userMetadata),
    isSuperAdmin: superAdmins.has(user.id),
    memberships: (memberships.data || [])
      .filter((m) => m.user_id === user.id)
      .map((m) => ({
        workspaceId: m.workspace_id,
        role: m.role,
        status: m.status,
        accountsOrgId: orgByWorkspace.get(m.workspace_id) ?? null,
      })),
    guestAccess: (guests.data || [])
      .filter((g) => g.user_id === user.id)
      .map((g) => {
        const workspaceId = workspaceByBoard.get(g.board_id) ?? null;
        return {
          boardId: g.board_id,
          workspaceId,
          accountsOrgId: workspaceId ? (orgByWorkspace.get(workspaceId) ?? null) : null,
        };
      }),
  }));
}
