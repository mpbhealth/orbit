"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { requireBoardAccess, requireUser } from "@/lib/auth/tenant";
import { canEditBoardSettings } from "@/lib/utils/permissions";
import { notifyInviteEmail } from "@/lib/mail/transactional";
import { boardPath } from "@/lib/nav";
import { normalizeGuestEmail } from "@/lib/auth/guest-paths";
import type { ActionResult } from "./workspaces";
import type { BoardGuest } from "@/types/database.types";

export async function listBoardGuestsAction(boardId: string): Promise<BoardGuest[]> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok || access.guest) return [];
  const { data } = await access.supabase
    .from("board_guests")
    .select("*")
    .eq("board_id", boardId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function inviteBoardGuestAction(
  boardId: string,
  email: string
): Promise<ActionResult<{ token: string }>> {
  const access = await requireBoardAccess(boardId);
  if (!access.ok) return { success: false, error: access.error };
  if (access.guest) return { success: false, error: "Guests cannot invite" };

  const { data: board } = await access.supabase
    .from("boards")
    .select("id, name, workspace_id, created_by")
    .eq("id", boardId)
    .maybeSingle();
  if (!board) return { success: false, error: "Board not found" };

  if (!canEditBoardSettings(access.role ?? null, board.created_by, access.user.id)) {
    return { success: false, error: "Forbidden" };
  }

  const normalized = normalizeGuestEmail(email);
  if (!normalized.includes("@")) {
    return { success: false, error: "Enter a valid email" };
  }

  const token = randomBytes(24).toString("base64url");
  const { data, error } = await access.supabase
    .from("board_guests")
    .insert({
      board_id: boardId,
      email: normalized,
      token,
      invited_by: access.user.id,
    })
    .select("id, token")
    .single();

  if (error || !data) {
    return { success: false, error: error?.message || "Could not invite guest" };
  }

  const { data: workspace } = await access.supabase
    .from("workspaces")
    .select("name")
    .eq("id", board.workspace_id)
    .maybeSingle();
  await notifyInviteEmail({
    workspaceId: board.workspace_id,
    workspaceName: workspace?.name || "Orbit",
    to: normalized,
    role: "guest",
    pending: true,
    entityId: data.id,
    actionUrl: `/join/guest/${encodeURIComponent(data.token)}`,
  });

  revalidatePath("/", "layout");
  return { success: true, data: { token: data.token } };
}

export async function revokeBoardGuestAction(guestId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: guest } = await supabase
    .from("board_guests")
    .select("id, board_id")
    .eq("id", guestId)
    .maybeSingle();
  if (!guest) return { success: false, error: "Guest not found" };

  const access = await requireBoardAccess(guest.board_id);
  if (!access.ok || access.guest) return { success: false, error: "Forbidden" };

  const { data: board } = await access.supabase
    .from("boards")
    .select("created_by")
    .eq("id", guest.board_id)
    .maybeSingle();
  if (!canEditBoardSettings(access.role ?? null, board?.created_by || "", access.user.id)) {
    return { success: false, error: "Forbidden" };
  }

  const { error } = await access.supabase.from("board_guests").delete().eq("id", guestId);
  if (error) return { success: false, error: error.message };
  revalidatePath("/", "layout");
  return { success: true };
}

export async function acceptBoardGuestAction(token: string): Promise<ActionResult<{ href: string }>> {
  const auth = await requireUser();
  if (!auth.ok) return { success: false, error: auth.error };

  const email = auth.user.email ? normalizeGuestEmail(auth.user.email) : "";
  if (!email) return { success: false, error: "Your account has no email" };

  const admin = await createAdminClient();
  const { data: guest } = await admin
    .from("board_guests")
    .select("id, board_id, email, accepted_at")
    .eq("token", token)
    .maybeSingle();

  if (!guest) return { success: false, error: "Invite not found" };
  if (normalizeGuestEmail(guest.email) !== email) {
    return { success: false, error: "Sign in with the invited email to join this board" };
  }

  const { error } = await admin
    .from("board_guests")
    .update({
      user_id: auth.user.id,
      accepted_at: guest.accepted_at || new Date().toISOString(),
    })
    .eq("id", guest.id);

  if (error) return { success: false, error: error.message };

  const { data: board } = await admin
    .from("boards")
    .select("id, workspace_id")
    .eq("id", guest.board_id)
    .maybeSingle();
  if (!board) return { success: false, error: "Board not found" };

  revalidatePath("/", "layout");
  return { success: true, data: { href: boardPath(board.workspace_id, board.id) } };
}
