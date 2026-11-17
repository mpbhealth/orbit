import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/types/database.types";
import { parseColumnType, validateCellValue } from "@/lib/columns";
import {
  kernelPatchFromCell,
  pickAssigneeColumn,
  pickDueColumn,
  pickStartColumn,
  pickTimelineColumn,
  type KernelColumn,
} from "@/lib/items/kernel-sync";
import { dispatchWorkspaceEvent } from "@/lib/events/dispatch";
import { CONNECT_EVENTS } from "./auth";

type Admin = SupabaseClient<Database>;

export type ConnectBoardSnapshot = {
  workspace: { id: string; name: string; accountsOrgId: string | null };
  members: Array<{ id: string; name: string }>;
  boards: Array<{
    id: string;
    name: string;
    description: string | null;
    groups: Array<{ id: string; name: string; color: string | null; position: number }>;
    columns: Array<{
      id: string;
      key: string;
      name: string;
      type: string;
      config: Json;
      position: number;
    }>;
    items: Array<{
      id: string;
      name: string;
      groupId: string | null;
      parentId: string | null;
      position: number;
      assigneeId: string | null;
      dueDate: string | null;
      updatedAt: string;
      cells: Array<{ columnId: string; value: Json }>;
    }>;
    comments: Array<{
      id: string;
      itemId: string;
      body: string;
      bodyHtml: string | null;
      userId: string;
      createdAt: string;
    }>;
  }>;
};

const PAGE = 1000;
const IN_CHUNK = 100;

async function fetchAllIn<T>(
  ids: string[],
  load: (
    chunk: string[],
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let index = 0; index < ids.length; index += IN_CHUNK) {
    const chunk = ids.slice(index, index + IN_CHUNK);
    rows.push(...(await fetchAll((from, to) => load(chunk, from, to))));
  }
  return rows;
}

async function fetchAll<T>(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await load(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function linkWorkspace(admin: Admin, accountsOrgId: string) {
  const { data, error } = await admin
    .from("workspaces")
    .select("id, name, accounts_org_id, created_by")
    .eq("accounts_org_id", accountsOrgId);
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (rows.length === 0) {
    throw new Error("No Orbit workspace for this Accounts org");
  }
  if (rows.length > 1) {
    throw new Error("More than one Orbit workspace uses this Accounts org");
  }
  return rows[0];
}

async function assertWorkspace(admin: Admin, workspaceId: string) {
  const { data, error } = await admin
    .from("workspaces")
    .select("id, name, accounts_org_id, created_by")
    .eq("id", workspaceId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Workspace not found");
  if (!data.created_by) throw new Error("Workspace has no owner");
  return data;
}

async function boardInWorkspace(admin: Admin, workspaceId: string, boardId: string) {
  const { data, error } = await admin
    .from("boards")
    .select("id, workspace_id")
    .eq("id", boardId)
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Board is not in this workspace");
  return data;
}

async function itemInWorkspace(admin: Admin, workspaceId: string, itemId: string) {
  const { data, error } = await admin
    .from("board_items")
    .select("id, board_id, group_id, parent_id, name, boards!inner(workspace_id)")
    .eq("id", itemId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const board = data?.boards as unknown as { workspace_id: string } | undefined;
  if (!data || board?.workspace_id !== workspaceId) {
    throw new Error("Item is not in this workspace");
  }
  return data;
}

export async function readWorkspaceBoards(
  admin: Admin,
  workspaceId: string,
  boardId?: string,
): Promise<ConnectBoardSnapshot> {
  const workspace = await assertWorkspace(admin, workspaceId);
  if (boardId) await boardInWorkspace(admin, workspaceId, boardId);

  const boards = await fetchAll<{
    id: string;
    name: string;
    description: string | null;
  }>((from, to) => {
    let query = admin
      .from("boards")
      .select("id, name, description")
      .eq("workspace_id", workspaceId)
      .is("deleted_at", null)
      .order("position", { ascending: true })
      .range(from, to);
    if (boardId) query = query.eq("id", boardId);
    return query;
  });

  const boardIds = boards.map((board) => board.id);
  if (boardIds.length === 0) {
    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        accountsOrgId: workspace.accounts_org_id,
      },
      members: await loadMembers(admin, workspaceId),
      boards: [],
    };
  }

  const [groups, columns, items, members] = await Promise.all([
    fetchAll<{ id: string; board_id: string; name: string; color: string | null; position: number }>(
      (from, to) =>
        admin
          .from("board_groups")
          .select("id, board_id, name, color, position")
          .in("board_id", boardIds)
          .is("deleted_at", null)
          .order("position", { ascending: true })
          .range(from, to),
    ),
    fetchAll<{
      id: string;
      board_id: string;
      key: string;
      name: string;
      type: string;
      config: Json;
      position: number;
    }>((from, to) =>
      admin
        .from("board_columns")
        .select("id, board_id, key, name, type, config, position")
        .in("board_id", boardIds)
        .order("position", { ascending: true })
        .range(from, to),
    ),
    fetchAll<{
      id: string;
      board_id: string;
      group_id: string | null;
      parent_id: string | null;
      name: string;
      position: number;
      assignee_id: string | null;
      due_date: string | null;
      updated_at: string;
    }>((from, to) =>
      admin
        .from("board_items")
        .select("id, board_id, group_id, parent_id, name, position, assignee_id, due_date, updated_at")
        .in("board_id", boardIds)
        .is("deleted_at", null)
        .order("position", { ascending: true })
        .range(from, to),
    ),
    loadMembers(admin, workspaceId),
  ]);

  const itemIds = items.map((item) => item.id);
  const [cells, comments] = await Promise.all([
    fetchAllIn<{ item_id: string; column_id: string; value: Json }>(itemIds, (chunk, from, to) =>
      admin
        .from("item_cells")
        .select("item_id, column_id, value")
        .in("item_id", chunk)
        .range(from, to),
    ),
    fetchAllIn<{
      id: string;
      item_id: string;
      body: string;
      body_html: string | null;
      user_id: string;
      created_at: string;
    }>(itemIds, (chunk, from, to) =>
      admin
        .from("item_comments")
        .select("id, item_id, body, body_html, user_id, created_at")
        .in("item_id", chunk)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .range(from, to),
    ),
  ]);

  const cellsByItem = new Map<string, Array<{ columnId: string; value: Json }>>();
  for (const cell of cells) {
    const list = cellsByItem.get(cell.item_id) ?? [];
    list.push({ columnId: cell.column_id, value: cell.value });
    cellsByItem.set(cell.item_id, list);
  }

  return {
    workspace: {
      id: workspace.id,
      name: workspace.name,
      accountsOrgId: workspace.accounts_org_id,
    },
    members,
    boards: boards.map((board) => ({
      id: board.id,
      name: board.name,
      description: board.description,
      groups: groups
        .filter((group) => group.board_id === board.id)
        .map((group) => ({
          id: group.id,
          name: group.name,
          color: group.color,
          position: group.position,
        })),
      columns: columns
        .filter((column) => column.board_id === board.id)
        .map((column) => ({
          id: column.id,
          key: column.key,
          name: column.name,
          type: column.type,
          config: column.config,
          position: column.position,
        })),
      items: items
        .filter((item) => item.board_id === board.id)
        .map((item) => ({
          id: item.id,
          name: item.name,
          groupId: item.group_id,
          parentId: item.parent_id,
          position: item.position,
          assigneeId: item.assignee_id,
          dueDate: item.due_date,
          updatedAt: item.updated_at,
          cells: cellsByItem.get(item.id) ?? [],
        })),
      comments: comments
        .filter((comment) => items.some((item) => item.id === comment.item_id && item.board_id === board.id))
        .map((comment) => ({
          id: comment.id,
          itemId: comment.item_id,
          body: comment.body,
          bodyHtml: comment.body_html,
          userId: comment.user_id,
          createdAt: comment.created_at,
        })),
    })),
  };
}

async function loadMembers(admin: Admin, workspaceId: string) {
  const memberships = await fetchAll<{ user_id: string }>((from, to) =>
    admin
      .from("workspace_memberships")
      .select("user_id")
      .eq("workspace_id", workspaceId)
      .eq("status", "active")
      .range(from, to),
  );
  const ids = memberships.map((row) => row.user_id);
  if (ids.length === 0) return [];
  const { data, error } = await admin.from("profiles").select("id, full_name").in("id", ids);
  if (error) throw new Error(error.message);
  return (data ?? []).map((profile) => ({
    id: profile.id,
    name: profile.full_name?.trim() || "Member",
  }));
}

export async function createConnectItem(
  admin: Admin,
  input: { workspaceId: string; boardId: string; groupId: string; name: string; parentId?: string | null },
) {
  const workspace = await assertWorkspace(admin, input.workspaceId);
  await boardInWorkspace(admin, input.workspaceId, input.boardId);
  const { data: group, error: groupError } = await admin
    .from("board_groups")
    .select("id")
    .eq("id", input.groupId)
    .eq("board_id", input.boardId)
    .is("deleted_at", null)
    .maybeSingle();
  if (groupError) throw new Error(groupError.message);
  if (!group) throw new Error("Group is not on this board");

  let parentId: string | null = null;
  if (input.parentId) {
    const parent = await itemInWorkspace(admin, input.workspaceId, input.parentId);
    if (parent.board_id !== input.boardId) throw new Error("Parent item is on another board");
    parentId = parent.id;
  }

  const positionQuery = admin
    .from("board_items")
    .select("position")
    .eq("board_id", input.boardId)
    .is("deleted_at", null)
    .order("position", { ascending: false })
    .limit(1);
  const { data: last } = parentId
    ? await positionQuery.eq("parent_id", parentId)
    : await positionQuery.eq("group_id", input.groupId).is("parent_id", null);
  const position = (last?.[0]?.position ?? -1) + 1;

  const { data, error } = await admin
    .from("board_items")
    .insert({
      board_id: input.boardId,
      group_id: input.groupId,
      parent_id: parentId,
      name: input.name,
      position,
      created_by: workspace.created_by,
    })
    .select("id, name, group_id, parent_id, position, updated_at")
    .single();
  if (error) throw new Error(error.message);

  await dispatchWorkspaceEvent({
    type: "item_created",
    workspaceId: input.workspaceId,
    boardId: input.boardId,
    itemId: data.id,
    userId: workspace.created_by,
  });
  return data;
}

export async function updateConnectItem(
  admin: Admin,
  input: { workspaceId: string; itemId: string; name?: string; groupId?: string },
) {
  const workspace = await assertWorkspace(admin, input.workspaceId);
  const item = await itemInWorkspace(admin, input.workspaceId, input.itemId);
  if (input.groupId) {
    const { data: group, error } = await admin
      .from("board_groups")
      .select("id")
      .eq("id", input.groupId)
      .eq("board_id", item.board_id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!group) throw new Error("Group is not on this board");
  }

  const patch: { name?: string; group_id?: string } = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.groupId) patch.group_id = input.groupId;
  const { data, error } = await admin
    .from("board_items")
    .update(patch)
    .eq("id", input.itemId)
    .is("deleted_at", null)
    .select("id, name, group_id, parent_id, position, updated_at")
    .single();
  if (error) throw new Error(error.message);

  await dispatchWorkspaceEvent({
    type: "item_updated",
    workspaceId: input.workspaceId,
    boardId: item.board_id,
    itemId: input.itemId,
    userId: workspace.created_by,
    newValue: patch,
  });
  return data;
}

export async function deleteConnectItem(admin: Admin, workspaceId: string, itemId: string) {
  const workspace = await assertWorkspace(admin, workspaceId);
  const item = await itemInWorkspace(admin, workspaceId, itemId);
  const { error } = await admin.rpc("soft_delete_item", { i_id: itemId });
  if (error) throw new Error(error.message);
  await dispatchWorkspaceEvent({
    type: "item_deleted",
    workspaceId,
    boardId: item.board_id,
    itemId,
    userId: workspace.created_by,
  });
  return { id: itemId };
}

function kernelPatch(columns: KernelColumn[], columnId: string, value: Json) {
  const column = columns.find((entry) => entry.id === columnId);
  if (!column) return {};
  const assignee = pickAssigneeColumn(columns);
  const due = pickDueColumn(columns);
  const start = pickStartColumn(columns);
  const timeline = pickTimelineColumn(columns);
  if (
    assignee?.id === columnId ||
    due?.id === columnId ||
    start?.id === columnId ||
    timeline?.id === columnId
  ) {
    return kernelPatchFromCell(column, value);
  }
  return {};
}

export async function updateConnectCell(
  admin: Admin,
  input: { workspaceId: string; itemId: string; columnId: string; value: Json },
) {
  const workspace = await assertWorkspace(admin, input.workspaceId);
  const item = await itemInWorkspace(admin, input.workspaceId, input.itemId);
  const { data: column, error: columnError } = await admin
    .from("board_columns")
    .select("id, key, name, type, config, board_id")
    .eq("id", input.columnId)
    .eq("board_id", item.board_id)
    .maybeSingle();
  if (columnError) throw new Error(columnError.message);
  if (!column) throw new Error("Column is not on this item's board");

  const parsedType = parseColumnType(column.type);
  if (!parsedType.ok) throw new Error(parsedType.error);
  if (parsedType.value === "mirror") throw new Error("Mirror columns are live and cannot be edited");

  const config =
    column.config && typeof column.config === "object" && !Array.isArray(column.config)
      ? (column.config as Record<string, unknown>)
      : {};
  const validated = validateCellValue(parsedType.value, input.value, config);
  if (!validated.ok) throw new Error(validated.error);

  const { data: cell, error } = await admin
    .from("item_cells")
    .upsert(
      {
        item_id: input.itemId,
        column_id: input.columnId,
        value: validated.value,
        updated_by: workspace.created_by,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "item_id,column_id" },
    )
    .select("item_id, column_id, value")
    .single();
  if (error) throw new Error(error.message);

  const { data: columns } = await admin
    .from("board_columns")
    .select("id, type, key, name")
    .eq("board_id", item.board_id);
  const patch = kernelPatch((columns ?? []) as KernelColumn[], input.columnId, validated.value);
  if (Object.keys(patch).length > 0) {
    await admin.from("board_items").update(patch).eq("id", input.itemId);
    if (patch.assignee_id !== undefined) {
      await dispatchWorkspaceEvent({
        type: "assignee_changed",
        workspaceId: input.workspaceId,
        boardId: item.board_id,
        itemId: input.itemId,
        userId: workspace.created_by,
        newValue: patch.assignee_id,
      });
    }
    if (patch.due_date !== undefined || patch.start_date !== undefined) {
      await dispatchWorkspaceEvent({
        type: "due_date_changed",
        workspaceId: input.workspaceId,
        boardId: item.board_id,
        itemId: input.itemId,
        userId: workspace.created_by,
        newValue: patch.due_date ?? patch.start_date,
      });
    }
  }

  await dispatchWorkspaceEvent({
    type: parsedType.value === "status" ? "status_changed" : "cell_updated",
    workspaceId: input.workspaceId,
    boardId: item.board_id,
    itemId: input.itemId,
    userId: workspace.created_by,
    newValue: validated.value,
  });

  return { cell, boardId: item.board_id };
}

export async function createConnectComment(
  admin: Admin,
  input: { workspaceId: string; itemId: string; body: string; bodyHtml?: string | null },
) {
  const workspace = await assertWorkspace(admin, input.workspaceId);
  const item = await itemInWorkspace(admin, input.workspaceId, input.itemId);
  const body = input.body.trim();
  if (!body) throw new Error("Comment cannot be empty");
  const { data, error } = await admin
    .from("item_comments")
    .insert({
      item_id: input.itemId,
      user_id: workspace.created_by,
      body,
      body_html: input.bodyHtml ?? null,
    })
    .select("id, item_id, body, body_html, user_id, created_at")
    .single();
  if (error) throw new Error(error.message);
  await dispatchWorkspaceEvent({
    type: "comment_added",
    workspaceId: input.workspaceId,
    boardId: item.board_id,
    itemId: input.itemId,
    userId: workspace.created_by,
    newValue: { commentId: data.id },
  });
  return { ...data, boardId: item.board_id };
}

export async function createConnectGroup(
  admin: Admin,
  input: { workspaceId: string; boardId: string; name: string; color?: string | null },
) {
  await assertWorkspace(admin, input.workspaceId);
  await boardInWorkspace(admin, input.workspaceId, input.boardId);
  const { data: last } = await admin
    .from("board_groups")
    .select("position")
    .eq("board_id", input.boardId)
    .is("deleted_at", null)
    .order("position", { ascending: false })
    .limit(1);
  const { data, error } = await admin
    .from("board_groups")
    .insert({
      board_id: input.boardId,
      name: input.name,
      color: input.color ?? null,
      position: (last?.[0]?.position ?? -1) + 1,
    })
    .select("id, name, color, position, board_id")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateConnectGroup(
  admin: Admin,
  input: { workspaceId: string; groupId: string; name?: string; color?: string | null; position?: number },
) {
  await assertWorkspace(admin, input.workspaceId);
  const { data: group, error: lookupError } = await admin
    .from("board_groups")
    .select("id, board_id, boards!inner(workspace_id)")
    .eq("id", input.groupId)
    .is("deleted_at", null)
    .maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  const board = group?.boards as unknown as { workspace_id: string } | undefined;
  if (!group || board?.workspace_id !== input.workspaceId) {
    throw new Error("Group is not in this workspace");
  }
  const patch: { name?: string; color?: string | null; position?: number } = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.color !== undefined) patch.color = input.color;
  if (input.position !== undefined) patch.position = input.position;
  const { data, error } = await admin
    .from("board_groups")
    .update(patch)
    .eq("id", input.groupId)
    .select("id, name, color, position, board_id")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function subscribeMarketFlow(
  admin: Admin,
  input: { workspaceId: string; url: string; secret: string },
) {
  const workspace = await assertWorkspace(admin, input.workspaceId);
  let parsed: URL;
  try {
    parsed = new URL(input.url);
  } catch {
    throw new Error("Webhook URL is invalid");
  }
  if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
    throw new Error("Webhook URL must be https");
  }

  const { data: existing, error: existingError } = await admin
    .from("webhooks")
    .select("id")
    .eq("workspace_id", input.workspaceId)
    .eq("name", "MarketFlow Work Boards")
    .maybeSingle();
  if (existingError) throw new Error(existingError.message);

  if (existing) {
    const { data, error } = await admin
      .from("webhooks")
      .update({
        url: input.url,
        secret: input.secret,
        events: [...CONNECT_EVENTS],
        is_enabled: true,
      })
      .eq("id", existing.id)
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { webhookId: data.id };
  }

  const { data, error } = await admin
    .from("webhooks")
    .insert({
      workspace_id: input.workspaceId,
      name: "MarketFlow Work Boards",
      url: input.url,
      events: [...CONNECT_EVENTS],
      secret: input.secret,
      is_enabled: true,
      created_by: workspace.created_by,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { webhookId: data.id };
}
