"use server";

import { requireWorkspaceMember } from "@/lib/auth/tenant";

export async function searchConnectItemsAction(
  workspaceId: string,
  boardId: string,
  query: string
): Promise<Array<{ id: string; name: string }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];

  const { data: board } = await access.supabase
    .from("boards")
    .select("id")
    .eq("id", boardId)
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!board) return [];

  let request = access.supabase
    .from("board_items")
    .select("id, name")
    .eq("board_id", boardId)
    .is("deleted_at", null)
    .is("parent_id", null)
    .order("position")
    .limit(20);

  const trimmed = query.trim();
  if (trimmed) {
    request = request.ilike("name", `%${trimmed}%`);
  }

  const { data } = await request;
  return data ?? [];
}

export async function listConnectBoardsAction(
  workspaceId: string,
  excludeBoardId: string
): Promise<Array<{ id: string; name: string }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];
  const { data } = await access.supabase
    .from("boards")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .neq("id", excludeBoardId)
    .is("deleted_at", null)
    .order("name");
  return data ?? [];
}

export async function listRemoteColumnsAction(
  workspaceId: string,
  boardId: string
): Promise<Array<{ id: string; name: string; type: string }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];
  const { data: board } = await access.supabase
    .from("boards")
    .select("id")
    .eq("id", boardId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!board) return [];
  const { data } = await access.supabase
    .from("board_columns")
    .select("id, name, type")
    .eq("board_id", boardId)
    .order("position");
  return (data ?? []).filter((column) => column.type !== "mirror");
}
