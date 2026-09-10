import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/lib/utils/permissions";

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 0,
  member: 1,
  admin: 2,
  owner: 3,
};

export type TenantOk = {
  ok: true;
  user: User;
  supabase: Awaited<ReturnType<typeof createClient>>;
  workspaceId?: string;
  role?: WorkspaceRole;
  guest?: boolean;
};

export type TenantErr = {
  ok: false;
  error: string;
};

export type TenantResult = TenantOk | TenantErr;

export async function requireUser(): Promise<TenantResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Not authenticated" };
  }

  return { ok: true, user, supabase };
}

export async function requireWorkspaceMember(
  workspaceId: string,
  options: { minRole?: WorkspaceRole } = {}
): Promise<TenantResult> {
  const auth = await requireUser();
  if (!auth.ok) return auth;

  const { data: membership } = await auth.supabase
    .from("workspace_memberships")
    .select("role, status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", auth.user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return { ok: false, error: "Forbidden" };
  }

  const role = membership.role as WorkspaceRole;
  if (
    options.minRole &&
    ROLE_RANK[role] < ROLE_RANK[options.minRole]
  ) {
    return { ok: false, error: "Forbidden" };
  }

  return {
    ok: true,
    user: auth.user,
    supabase: auth.supabase,
    workspaceId,
    role,
  };
}

export async function requireBoardAccess(
  boardId: string,
  options: { minRole?: WorkspaceRole } = {}
): Promise<TenantResult> {
  const auth = await requireUser();
  if (!auth.ok) return auth;

  const { data: board } = await auth.supabase
    .from("boards")
    .select("id, workspace_id")
    .eq("id", boardId)
    .maybeSingle();

  if (!board) {
    return { ok: false, error: "Forbidden" };
  }

  const member = await requireWorkspaceMember(board.workspace_id, options);
  if (member.ok) return member;

  if (options.minRole && options.minRole !== "viewer") {
    return { ok: false, error: "Forbidden" };
  }

  const { data: guest } = await auth.supabase
    .from("board_guests")
    .select("id")
    .eq("board_id", boardId)
    .eq("user_id", auth.user.id)
    .not("accepted_at", "is", null)
    .maybeSingle();

  if (!guest) {
    return { ok: false, error: "Forbidden" };
  }

  return {
    ok: true,
    user: auth.user,
    supabase: auth.supabase,
    workspaceId: board.workspace_id,
    role: "viewer",
    guest: true,
  };
}

export function guestWriteBlocked(access: TenantOk): { success: false; error: string } | null {
  if (!access.guest) return null;
  return { success: false, error: "Guests can view this board but cannot edit" };
}

export async function requireItemAccess(
  itemId: string,
  options: { minRole?: WorkspaceRole } = {}
): Promise<TenantResult & { boardId?: string }> {
  const auth = await requireUser();
  if (!auth.ok) return auth;

  const { data: item } = await auth.supabase
    .from("board_items")
    .select("id, board_id")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    return { ok: false, error: "Forbidden" };
  }

  const access = await requireBoardAccess(item.board_id, options);
  if (!access.ok) return access;
  return { ...access, boardId: item.board_id };
}

export function roleAtLeast(role: WorkspaceRole | undefined, minRole: WorkspaceRole): boolean {
  if (!role) return false;
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}

type ScopedClient = Awaited<ReturnType<typeof createClient>>;

export async function boardInWorkspace(
  supabase: ScopedClient,
  boardId: string,
  workspaceId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("boards")
    .select("id")
    .eq("id", boardId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  return Boolean(data);
}

export async function itemInWorkspace(
  supabase: ScopedClient,
  itemId: string,
  workspaceId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("board_items")
    .select("id, board:boards!inner(workspace_id)")
    .eq("id", itemId)
    .maybeSingle();
  const board = data?.board as unknown as { workspace_id?: string } | null;
  return board?.workspace_id === workspaceId;
}

export async function channelInWorkspace(
  supabase: ScopedClient,
  channelId: string,
  workspaceId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("workspace_channels")
    .select("id")
    .eq("id", channelId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  return Boolean(data);
}

export async function memberInWorkspace(
  supabase: ScopedClient,
  userId: string,
  workspaceId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("workspace_memberships")
    .select("user_id")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  return Boolean(data);
}

export function isWorkspaceHref(href: string, workspaceId: string): boolean {
  if (href.startsWith("http://") || href.startsWith("https://") || href.startsWith("//")) {
    return false;
  }
  const path = href.split("?")[0] || "";
  if (
    path.startsWith("/learn") ||
    path === "/my-work" ||
    path.startsWith("/my-work/") ||
    path === "/notifications" ||
    path.startsWith("/notifications/") ||
    path === "/home" ||
    path === "/profile"
  ) {
    return true;
  }
  const prefix = `/workspaces/${workspaceId}`;
  return path === prefix || path.startsWith(`${prefix}/`);
}
