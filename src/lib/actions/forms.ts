"use server";

import { revalidatePath } from "next/cache";
import { requireBoardAccess } from "@/lib/auth/tenant";
import { deleteForm, getForm, updateForm } from "@/lib/db/forms";
import type { ActionResult } from "./workspaces";

async function assertFormOnBoard(formId: string, boardId: string) {
  const form = await getForm(formId);
  if (!form || form.board_id !== boardId) {
    return { ok: false as const, error: "Form not found" };
  }
  return { ok: true as const, form };
}

export async function setFormEnabledAction(
  formId: string,
  boardId: string,
  enabled: boolean
): Promise<ActionResult> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const check = await assertFormOnBoard(formId, boardId);
  if (!check.ok) {
    return { success: false, error: check.error };
  }

  const result = await updateForm(formId, { is_enabled: enabled });
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath("/", "layout");
  return { success: true };
}

export async function deleteFormAction(
  formId: string,
  boardId: string
): Promise<ActionResult> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }
  const check = await assertFormOnBoard(formId, boardId);
  if (!check.ok) {
    return { success: false, error: check.error };
  }

  const result = await deleteForm(formId);
  if (!result.success) {
    return { success: false, error: result.error };
  }
  revalidatePath("/", "layout");
  return { success: true };
}
