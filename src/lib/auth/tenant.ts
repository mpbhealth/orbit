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

  return requireWorkspaceMember(board.workspace_id, options);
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
