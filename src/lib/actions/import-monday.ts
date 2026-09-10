"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { getWorkspaceMembers } from "@/lib/db/items";
import { notifyAssignment } from "@/lib/actions/notifications";
import { isColumnType, type ColumnType } from "@/lib/columns";
import {
  asIsoDate,
  buildMondayPreview,
  commentBodyForImport,
  ingestMondayFiles,
  matchPerson,
  MONDAY_SOURCE,
  parseMondayCellValue,
  parseMondayDumpFromFile,
  pullMondayDump,
  type MondayBoard,
  type MondayPreview,
} from "@/lib/import/monday";
import type { ActionResult } from "./workspaces";
import type { Json, Profile } from "@/types/database.types";

export type MondayCommitReport = {
  boardId: string | null;
  boardName: string;
  created: boolean;
  skipped: boolean;
  itemsCreated: number;
  comments: number;
  files: number;
  dependencies: number;
  timeEntries: number;
  unmappedBlocked: number;
};

async function requireImporter(workspaceId: string) {
  return requireWorkspaceMember(workspaceId, { minRole: "admin" });
}

async function memberEmails(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  members: Profile[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  await Promise.all(
    members.map(async (member) => {
      const { data } = await admin.auth.admin.getUserById(member.id);
      if (data.user?.email) {
        map.set(member.id, data.user.email);
      }
    })
  );
  return map;
}

export async function previewMondayImport(
  workspaceId: string,
  formData: FormData
): Promise<ActionResult<MondayPreview & { jobId: string }>> {
  const access = await requireImporter(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const token = String(formData.get("token") || "").trim();
  const file = formData.get("file");

  try {
    const dump =
      file instanceof File && file.size > 0
        ? await parseMondayDumpFromFile({
            name: file.name,
            bytes: await file.arrayBuffer(),
          })
        : token
          ? await pullMondayDump(token)
          : null;

    if (!dump) {
      return { success: false, error: "Upload a Monday export or paste a one-time API token" };
    }

    const preview = buildMondayPreview(dump);
    const admin = await createAdminClient();
    const { data: job, error } = await admin
      .from("import_jobs")
      .insert({
        workspace_id: workspaceId,
        source: MONDAY_SOURCE,
        status: "preview",
        stats: preview.stats,
        created_by: access.user.id,
      })
      .select("id")
      .single();

    if (error || !job) {
      return { success: false, error: error?.message || "Could not create import job" };
    }

    return { success: true, data: { ...preview, jobId: job.id } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Could not read Monday dump",
    };
  }
}

export async function commitMondayImport(
  workspaceId: string,
  board: MondayBoard,
  options: { token?: string; jobId?: string } = {}
): Promise<ActionResult<MondayCommitReport>> {
  const access = await requireImporter(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const blocked = board.columns.filter((column) => !column.receiver).length;
  if (blocked > 0) {
    return {
      success: false,
      error: "Unmapped columns block commit until a receiver exists",
    };
  }

  const admin = await createAdminClient();
  const members = await getWorkspaceMembers(workspaceId);
  const emails = await memberEmails(admin, members);
  const report: MondayCommitReport = {
    boardId: null,
    boardName: board.name,
    created: false,
    skipped: false,
    itemsCreated: 0,
    comments: 0,
    files: 0,
    dependencies: 0,
    timeEntries: 0,
    unmappedBlocked: 0,
  };

  if (options.jobId) {
    await admin
      .from("import_jobs")
      .update({ status: "committing", updated_at: new Date().toISOString() })
      .eq("id", options.jobId)
      .eq("workspace_id", workspaceId);
  }

  try {
    const { data: existing } = await admin
      .from("boards")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("external_source", MONDAY_SOURCE)
      .eq("external_id", board.externalId)
      .is("deleted_at", null)
      .maybeSingle();

    if (existing) {
      const { count } = await admin
        .from("board_items")
        .select("id", { count: "exact", head: true })
        .eq("board_id", existing.id)
        .is("deleted_at", null);
      if ((count ?? 0) > 0) {
        report.skipped = true;
        report.boardId = existing.id;
        await finishJob(admin, options.jobId, workspaceId, "done", { skipped: 1 });
        return { success: true, data: report };
      }
      await admin.from("boards").delete().eq("id", existing.id);
    }

    const { data: createdBoard, error: boardError } = await admin
      .from("boards")
      .insert({
        workspace_id: workspaceId,
        name: board.name.slice(0, 100) || "Monday board",
        created_by: access.user.id,
        external_source: MONDAY_SOURCE,
        external_id: board.externalId,
      })
      .select("id")
      .single();

    if (boardError || !createdBoard) {
      throw new Error(boardError?.message || "Could not create board");
    }

    report.boardId = createdBoard.id;
    report.created = true;

    await admin.from("board_groups").delete().eq("board_id", createdBoard.id);
    await admin.from("board_columns").delete().eq("board_id", createdBoard.id);

    const groupIds = new Map<string, string>();
    const groups = board.groups.length > 0 ? board.groups : [{ externalId: "default", name: "Default" }];
    for (const [index, group] of groups.entries()) {
      const { data, error } = await admin
        .from("board_groups")
        .insert({
          board_id: createdBoard.id,
          name: group.name.slice(0, 100) || "Group",
          position: index,
          color: group.color || null,
        })
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "Could not create group");
      groupIds.set(group.externalId, data.id);
    }

    const defaultGroupId = [...groupIds.values()][0];
    const columnIds = new Map<string, string>();
    const usedKeys = new Set<string>();

    for (const [index, column] of board.columns.entries()) {
      if (!isColumnType(column.orbitType)) continue;
      let key = column.orbitType === "status" && !usedKeys.has("status") ? "status" : column.externalId.slice(0, 40);
      key = key.replace(/[^a-zA-Z0-9_]/g, "_") || `col_${index}`;
      if (usedKeys.has(key)) key = `${key}_${index}`;
      usedKeys.add(key);

      const { data, error } = await admin
        .from("board_columns")
        .insert({
          board_id: createdBoard.id,
          key,
          name: column.name.slice(0, 80) || "Column",
          type: column.orbitType as ColumnType,
          config: column.config as Json,
          position: index,
        })
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "Could not create column");
      columnIds.set(column.externalId, data.id);
    }

    const parents = board.items.filter((item) => !item.parentExternalId);
    const children = board.items.filter((item) => item.parentExternalId);
    const itemIds = new Map<string, string>();

    const insertItems = async (rows: typeof board.items, resolveParent: boolean) => {
      for (const [index, item] of rows.entries()) {
        const parentId = resolveParent
          ? itemIds.get(item.parentExternalId || "") ||
            findItemIdByName(item.parentExternalId, board.items, itemIds)
          : null;
        const groupId = groupIds.get(item.groupExternalId) || defaultGroupId;
        const assignee = item.assigneeRaw
          ? matchPerson(item.assigneeRaw, members, emails)
          : undefined;

        const { data, error } = await admin
          .from("board_items")
          .insert({
            board_id: createdBoard.id,
            group_id: groupId,
            name: item.name.slice(0, 500) || "Untitled",
            position: index,
            parent_id: parentId,
            assignee_id: assignee?.id || null,
            due_date: asIsoDate(item.dueDate) || null,
            start_date: asIsoDate(item.startDate) || null,
            estimated_minutes: item.estimateMinutes ?? null,
            created_by: access.user.id,
            external_source: MONDAY_SOURCE,
            external_id: item.externalId,
          })
          .select("id")
          .single();

        if (error || !data) throw new Error(error?.message || "Could not create item");
        itemIds.set(item.externalId, data.id);
        report.itemsCreated += 1;

        const cells = Object.values(item.cells)
          .map((cell) => {
            const column = board.columns.find((entry) => entry.externalId === cell.columnExternalId);
            const columnId = columnIds.get(cell.columnExternalId);
            if (!column || !columnId || !isColumnType(column.orbitType)) return null;
            let value = cell.value;
            if (column.orbitType === "person") {
              const person = matchPerson(cell.raw, members, emails) || assignee;
              value = person ? { userId: person.id } : {};
            } else if (!value || Object.keys(value as object).length === 0) {
              value = parseMondayCellValue(column, cell.raw, members);
            }
            return {
              item_id: data.id,
              column_id: columnId,
              value: value as Json,
              updated_by: access.user.id,
            };
          })
          .filter((row): row is NonNullable<typeof row> => Boolean(row));

        if (cells.length > 0) {
          const { error: cellError } = await admin.from("item_cells").insert(cells);
          if (cellError) throw new Error(cellError.message);
        }

        if (assignee && assignee.id !== access.user.id) {
          await notifyAssignment(data.id, assignee.id, access.user.id);
        }

        await admin.from("activity_log").insert({
          workspace_id: workspaceId,
          actor_id: access.user.id,
          entity_type: "item",
          entity_id: data.id,
          action: "created",
          diff: [{ field: "import", old: null, new: MONDAY_SOURCE }] as unknown as Json,
        });

        for (const update of item.updates) {
          const author = update.authorName ? matchPerson(update.authorName, members, emails) : undefined;
          const { error: commentError } = await admin.from("item_comments").insert({
            item_id: data.id,
            user_id: author?.id || access.user.id,
            body: commentBodyForImport(update.body, update.authorName, author),
            created_at: update.createdAt || undefined,
            external_source: MONDAY_SOURCE,
            external_id: update.externalId,
          });
          if (!commentError) report.comments += 1;
        }

        if (item.files.length > 0) {
          const ingested = await ingestMondayFiles({
            admin,
            workspaceId,
            boardId: createdBoard.id,
            itemId: data.id,
            userId: access.user.id,
            files: item.files,
            token: options.token,
          });
          report.files += ingested.length;

          const fileColumn = board.columns.find((column) => column.orbitType === "file");
          const fileColumnId = fileColumn ? columnIds.get(fileColumn.externalId) : undefined;
          if (fileColumnId && ingested.length > 0) {
            await admin.from("item_cells").upsert(
              {
                item_id: data.id,
                column_id: fileColumnId,
                value: { files: ingested } as Json,
                updated_by: access.user.id,
              },
              { onConflict: "item_id,column_id" }
            );
          }
        }

        for (const entry of item.timeEntries) {
          const { error: timeError } = await admin.from("time_entries").insert({
            item_id: data.id,
            user_id: access.user.id,
            duration_minutes: Math.max(1, Math.round(entry.minutes)),
            description: entry.description || "Imported from Monday",
            started_at: entry.startedAt || null,
            ended_at: entry.endedAt || null,
            is_running: false,
          });
          if (!timeError) report.timeEntries += 1;
        }
      }
    };

    await insertItems(parents, false);
    await insertItems(children, true);

    for (const item of board.items) {
      const targetId = itemIds.get(item.externalId);
      if (!targetId) continue;
      for (const sourceExternal of item.dependencies) {
        const sourceId =
          itemIds.get(sourceExternal) || findItemIdByName(sourceExternal, board.items, itemIds);
        if (!sourceId || sourceId === targetId) continue;
        const { error } = await admin.from("item_dependencies").insert({
          source_item_id: sourceId,
          target_item_id: targetId,
          type: "blocks",
          created_by: access.user.id,
        });
        if (!error) report.dependencies += 1;
      }
    }

    await finishJob(admin, options.jobId, workspaceId, "done", {
      created: report.itemsCreated,
      comments: report.comments,
      files: report.files,
      dependencies: report.dependencies,
      timeEntries: report.timeEntries,
      skipped: 0,
    });

    revalidatePath("/", "layout");
    return { success: true, data: report };
  } catch (error) {
    if (report.created && report.boardId) {
      await admin.from("boards").delete().eq("id", report.boardId);
    }
    await finishJob(admin, options.jobId, workspaceId, "failed", {
      error: "commit_failed",
    });
    return {
      success: false,
      error: error instanceof Error ? error.message : "Import failed",
    };
  }
}

function findItemIdByName(
  raw: string | undefined,
  items: MondayBoard["items"],
  ids: Map<string, string>
): string | null {
  if (!raw) return null;
  const needle = raw.trim().toLowerCase().replace(/-/g, " ");
  const match = items.find(
    (item) => item.name.trim().toLowerCase() === needle || item.externalId === raw
  );
  return match ? ids.get(match.externalId) || null : null;
}

async function finishJob(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  jobId: string | undefined,
  workspaceId: string,
  status: "done" | "failed",
  stats: Record<string, number | string>
) {
  if (!jobId) return;
  await admin
    .from("import_jobs")
    .update({
      status,
      stats,
      updated_at: new Date().toISOString(),
    })
    .eq("id", jobId)
    .eq("workspace_id", workspaceId);
}
