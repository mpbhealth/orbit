"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getBoardWithGroups } from "@/lib/db/boards";
import { getBoardItems, getWorkspaceMembers } from "@/lib/db/items";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import {
  MAX_CSV_BYTES,
  csvRecords,
  exportBoardCsv,
  filenameForBoard,
  prepareImportRows,
  suggestMappings,
  type CsvColumnMapping,
} from "@/lib/csv";
import { canEditItems } from "@/lib/utils/permissions";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";

const mappingSchema = z.object({
  header: z.string().min(1).max(120),
  kind: z.enum(["name", "group", "column", "skip"]),
  columnId: z.string().uuid().optional(),
});

export async function exportBoardCsvAction(
  boardId: string,
  mode: "all" | "ids" = "all",
  itemIds?: string[]
): Promise<ActionResult<{ csv: string; filename: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const board = await getBoardWithGroups(boardId);
  if (!board) {
    return { success: false, error: "Board not found" };
  }

  const [items, members] = await Promise.all([
    getBoardItems(boardId),
    getWorkspaceMembers(board.workspace_id),
  ]);

  const selected =
    mode === "ids" && itemIds && itemIds.length > 0
      ? items.filter((item) => itemIds.includes(item.id))
      : items;

  return {
    success: true,
    data: {
      csv: exportBoardCsv({
        items: selected,
        columns: board.columns,
        groups: board.groups,
        members,
      }),
      filename: filenameForBoard(board.name),
    },
  };
}

export async function previewBoardCsvAction(
  boardId: string,
  csvText: string
): Promise<
  ActionResult<{
    headers: string[];
    preview: string[][];
    mappings: CsvColumnMapping[];
    rowCount: number;
  }>
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const board = await getBoardWithGroups(boardId);
  if (!board) {
    return { success: false, error: "Board not found" };
  }

  if (new TextEncoder().encode(csvText).length > MAX_CSV_BYTES) {
    return { success: false, error: "CSV must be 512 KB or smaller" };
  }

  let parsed: ReturnType<typeof csvRecords>;
  try {
    parsed = csvRecords(csvText);
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid CSV" };
  }

  if (parsed.headers.length === 0) {
    return { success: false, error: "CSV is empty" };
  }

  return {
    success: true,
    data: {
      headers: parsed.headers,
      preview: parsed.rows.slice(0, 5),
      mappings: suggestMappings(parsed.headers, board.columns),
      rowCount: parsed.rows.length,
    },
  };
}

export async function importBoardCsvAction(input: {
  boardId: string;
  fallbackGroupId: string;
  csvText: string;
  mappings: CsvColumnMapping[];
}): Promise<
  ActionResult<{ created: number; skipped: number; errors: Array<{ row: number; message: string }> }>
> {
  const parsedMappings = z.array(mappingSchema).min(1).safeParse(input.mappings);
  if (!parsedMappings.success) {
    return { success: false, error: "Invalid column mapping" };
  }

  if (new TextEncoder().encode(input.csvText).length > MAX_CSV_BYTES) {
    return { success: false, error: "CSV must be 512 KB or smaller" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const board = await getBoardWithGroups(input.boardId);
  if (!board) {
    return { success: false, error: "Board not found" };
  }

  const workspace = await getWorkspaceWithRole(board.workspace_id);
  if (!workspace || !canEditItems(workspace.role)) {
    return { success: false, error: "You cannot import items on this board" };
  }

  const members = await getWorkspaceMembers(board.workspace_id);

  let prepared;
  try {
    prepared = prepareImportRows({
      csvText: input.csvText,
      mappings: parsedMappings.data,
      columns: board.columns,
      groups: board.groups,
      members,
      fallbackGroupId: input.fallbackGroupId,
    });
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Invalid CSV" };
  }

  const positions = new Map<string, number>();
  for (const group of board.groups) {
    const { data: last } = await supabase
      .from("board_items")
      .select("position")
      .eq("group_id", group.id)
      .is("deleted_at", null)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    positions.set(group.id, last?.position ?? -1);
  }

  let created = 0;
  const errors = [...prepared.errors];

  for (const row of prepared.rows) {
    const nextPosition = (positions.get(row.groupId) ?? -1) + 1;
    positions.set(row.groupId, nextPosition);

    const { data: item, error } = await supabase
      .from("board_items")
      .insert({
        board_id: board.id,
        group_id: row.groupId,
        name: row.name,
        position: nextPosition,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error || !item) {
      errors.push({ row: 0, message: `Could not create “${row.name}”: ${error?.message || "unknown error"}` });
      continue;
    }

    if (row.cells.length > 0) {
      const { error: cellError } = await supabase.from("item_cells").insert(
        row.cells.map((cell) => ({
          item_id: item.id,
          column_id: cell.columnId,
          value: cell.value as Json,
          updated_by: user.id,
        }))
      );
      if (cellError) {
        errors.push({ row: 0, message: `${row.name}: ${cellError.message}` });
      }
    }

    created += 1;
  }

  revalidatePath(`/workspaces/${board.workspace_id}/boards/${board.id}`);
  revalidatePath("/", "layout");

  return {
    success: true,
    data: {
      created,
      skipped: prepared.rows.length - created,
      errors,
    },
  };
}
