"use server";

import { z } from "zod";
import { updateItem } from "@/lib/actions/items";
import { inviteMemberByEmail } from "@/lib/actions/workspaces";
import { findAuthUserByEmail } from "@/lib/auth/find-user";
import {
  boardInWorkspace,
  itemInWorkspace,
  memberInWorkspace,
  requireWorkspaceMember,
  roleAtLeast,
} from "@/lib/auth/tenant";
import { upsertBoardMembership } from "@/lib/db/permissions";
import { gmailConfigured, graphConfigured } from "@/lib/mail/accounts";
import { sendMailboxMessage } from "@/lib/mail/send";
import { syncGraphInbox } from "@/lib/mail/sync";
import { absoluteOrbitUrl, orbitWorkNotice } from "@/lib/mail/orbit-email";
import { sendOrbitWorkEmail } from "@/lib/mail/transactional";
import { workspacePath } from "@/lib/nav/routes";
import { createClient } from "@/lib/supabase/server";
import { isOAuthReady } from "@/lib/workspace/app-secrets";
import type { ActionResult } from "./workspaces";

type ScopedClient = Awaited<ReturnType<typeof createClient>>;

const mailWorkSchema = z.object({
  workspaceId: z.string().uuid(),
  action: z.enum(["share", "invite", "assign"]),
  targetType: z.enum(["item", "board"]),
  targetId: z.string().uuid(),
  email: z.string().email(),
  mailMessageId: z.string().uuid().optional(),
});

export async function listMailAccounts(workspaceId: string) {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { accounts: [], graphReady: graphConfigured(), gmailReady: gmailConfigured() };
  }

  const [graphReady, gmailReady] = await Promise.all([
    isOAuthReady(workspaceId, "graph"),
    isOAuthReady(workspaceId, "gmail"),
  ]);

  const { data } = await access.supabase
    .from("mail_accounts")
    .select("id, provider, email, status, last_sync_at, last_error")
    .eq("workspace_id", workspaceId)
    .eq("user_id", access.user.id)
    .order("created_at");

  return {
    accounts: data || [],
    graphReady,
    gmailReady,
  };
}

export async function disconnectMailbox(
  workspaceId: string,
  accountId: string
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const { error } = await access.supabase
    .from("mail_accounts")
    .delete()
    .eq("id", accountId)
    .eq("workspace_id", workspaceId)
    .eq("user_id", access.user.id);

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function listMailMessages(workspaceId: string, accountId?: string) {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];

  let query = access.supabase
    .from("mail_messages")
    .select("id, account_id, subject, snippet, from_email, from_name, folder, is_draft, received_at, sent_at")
    .eq("workspace_id", workspaceId)
    .order("received_at", { ascending: false })
    .limit(50);

  if (accountId) query = query.eq("account_id", accountId);
  const { data } = await query;
  return data || [];
}

export async function syncMailbox(workspaceId: string, accountId: string): Promise<ActionResult<{ count: number }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const { data: account } = await access.supabase
    .from("mail_accounts")
    .select("id, provider, user_id")
    .eq("id", accountId)
    .eq("user_id", access.user.id)
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  if (!account) return { success: false, error: "Mailbox not found" };
  if (account.provider !== "graph") {
    return { success: false, error: "Gmail inbox sync is blocked until CASA. Use send only." };
  }

  const result = await syncGraphInbox(accountId, workspaceId);
  return { success: true, data: result };
}

export async function sendConnectedMail(input: {
  workspaceId: string;
  accountId?: string;
  to: string;
  subject: string;
  text: string;
}): Promise<ActionResult> {
  const access = await requireWorkspaceMember(input.workspaceId);
  if (!access.ok) return { success: false, error: access.error };
  const result = await sendMailboxMessage({
    workspaceId: input.workspaceId,
    userId: access.user.id,
    accountId: input.accountId,
    to: input.to,
    subject: input.subject,
    text: input.text,
  });
  if (!result.success) return { success: false, error: result.error };
  return { success: true };
}

export async function linkMailToItem(input: {
  workspaceId: string;
  mailMessageId: string;
  itemId: string;
}): Promise<ActionResult<{ id: string }>> {
  const access = await requireWorkspaceMember(input.workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const { data: message } = await access.supabase
    .from("mail_messages")
    .select("id")
    .eq("id", input.mailMessageId)
    .eq("workspace_id", input.workspaceId)
    .maybeSingle();
  if (!message) return { success: false, error: "Forbidden" };

  if (!(await itemInWorkspace(access.supabase, input.itemId, input.workspaceId))) {
    return { success: false, error: "Forbidden" };
  }

  const { data, error } = await access.supabase
    .from("mail_links")
    .insert({
      workspace_id: input.workspaceId,
      mail_message_id: input.mailMessageId,
      item_id: input.itemId,
      created_by: access.user.id,
    })
    .select("id")
    .single();

  if (error || !data) return { success: false, error: error?.message || "Link failed" };
  return { success: true, data: { id: data.id } };
}

export async function applyMailWorkAction(input: {
  workspaceId: string;
  action: "share" | "invite" | "assign";
  targetType: "item" | "board";
  targetId: string;
  email: string;
  mailMessageId?: string;
}): Promise<ActionResult<{ message: string }>> {
  const parsed = mailWorkSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.errors[0].message };
  }

  const { workspaceId, action, targetType, targetId, email, mailMessageId } = parsed.data;
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const target = await resolveMailWorkTarget(access.supabase, workspaceId, targetType, targetId);
  if (!target) return { success: false, error: "Forbidden" };

  const { data: profile } = await access.supabase
    .from("profiles")
    .select("full_name")
    .eq("id", access.user.id)
    .maybeSingle();
  const fromName = profile?.full_name?.trim() || "A teammate";
  const { data: workspace } = await access.supabase
    .from("workspaces")
    .select("name")
    .eq("id", workspaceId)
    .maybeSingle();
  const notice = orbitWorkNotice({
    action,
    targetType,
    name: target.name,
    url: target.url,
    fromName,
    workspaceName: workspace?.name || "Orbit",
  });

  if (action === "share") {
    const recipient = await findAuthUserByEmail(email);
    const sent = await sendOrbitWorkEmail({
      workspaceId,
      template: "work_share",
      entityId: `${targetType}:${targetId}:${crypto.randomUUID()}`,
      userId: recipient.user?.id || access.user.id,
      to: email,
      notice,
      skipPreference: true,
    });
    if (!sent.sent) return { success: false, error: sent.reason };

    if (mailMessageId && targetType === "item") {
      await linkMailToItem({ workspaceId, mailMessageId, itemId: targetId });
    }

    return {
      success: true,
      data: { message: `Shared ${target.noun} “${target.name}” from Orbit email` },
    };
  }

  const person = await ensureMailWorkMember({
    workspaceId,
    email,
    canInvite: roleAtLeast(access.role, "admin"),
  });
  if (!person.ok) return { success: false, error: person.error };

  if (action === "invite") {
    const membership = await upsertBoardMembership(target.boardId, person.userId, {
      role: "member",
    });
    if (!membership.success) {
      return { success: false, error: membership.error || "Could not add them to the board" };
    }
    const sent = await sendOrbitWorkEmail({
      workspaceId,
      template: "work_invite",
      entityId: `${targetType}:${targetId}:${person.userId}`,
      userId: person.userId,
      to: email,
      notice,
      skipPreference: true,
    });
    if (!sent.sent && !sent.skipped) {
      return { success: false, error: `They were added, but Orbit email failed: ${sent.reason}` };
    }
    const invitedNote = person.alreadyMember
      ? `Added ${email} to ${target.noun} “${target.name}” and emailed them`
      : `Invited ${email} to the workspace and ${target.noun} “${target.name}”`;
    return { success: true, data: { message: invitedNote } };
  }

  if (targetType === "item") {
    const assigned = await updateItem(targetId, { assignee_id: person.userId });
    if (!assigned.success) {
      return { success: false, error: assigned.error || "Could not assign the task" };
    }
  } else {
    const assignedBoard = await upsertBoardMembership(target.boardId, person.userId, {
      role: "member",
    });
    if (!assignedBoard.success) {
      return { success: false, error: assignedBoard.error || "Could not assign the board" };
    }
  }

  const sent = await sendOrbitWorkEmail({
    workspaceId,
    template: "work_assign",
    entityId: `${targetType}:${targetId}:${person.userId}:${Date.now()}`,
    userId: person.userId,
    to: email,
    notice,
    skipPreference: true,
  });
  if (!sent.sent && !sent.skipped) {
    return { success: false, error: `Assigned, but Orbit email failed: ${sent.reason}` };
  }

  return {
    success: true,
    data: {
      message:
        targetType === "item"
          ? `Assigned “${target.name}” to ${email}`
          : `Assigned ${email} to board “${target.name}”`,
    },
  };
}

type MailWorkTarget = {
  noun: "task" | "board";
  name: string;
  boardId: string;
  url: string;
};

async function resolveMailWorkTarget(
  supabase: ScopedClient,
  workspaceId: string,
  targetType: "item" | "board",
  targetId: string
): Promise<MailWorkTarget | null> {
  if (targetType === "item") {
    if (!(await itemInWorkspace(supabase, targetId, workspaceId))) return null;
    const { data } = await supabase
      .from("board_items")
      .select("id, name, board_id, board:boards!inner(id, name, workspace_id)")
      .eq("id", targetId)
      .maybeSingle();
    const board = data?.board as unknown as { id?: string; name?: string; workspace_id?: string } | null;
    if (!data || !board?.id || board.workspace_id !== workspaceId) return null;
    return {
      noun: "task",
      name: data.name,
      boardId: board.id,
      url: absoluteOrbitUrl(`${workspacePath(workspaceId, `boards/${board.id}`)}?item=${data.id}`),
    };
  }

  if (!(await boardInWorkspace(supabase, targetId, workspaceId))) return null;
  const { data } = await supabase
    .from("boards")
    .select("id, name")
    .eq("id", targetId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!data) return null;
  return {
    noun: "board",
    name: data.name,
    boardId: data.id,
    url: absoluteOrbitUrl(workspacePath(workspaceId, `boards/${data.id}`)),
  };
}

async function ensureMailWorkMember(input: {
  workspaceId: string;
  email: string;
  canInvite: boolean;
}): Promise<{ ok: true; userId: string; alreadyMember: boolean } | { ok: false; error: string }> {
  const found = await findAuthUserByEmail(input.email);
  if (found.error) return { ok: false, error: found.error };
  if (!found.user) {
    return { ok: false, error: "User not found. They must create an account first." };
  }

  const access = await requireWorkspaceMember(input.workspaceId);
  if (!access.ok) return { ok: false, error: access.error };

  const alreadyMember = await memberInWorkspace(access.supabase, found.user.id, input.workspaceId);
  if (alreadyMember) {
    return { ok: true, userId: found.user.id, alreadyMember: true };
  }
  if (!input.canInvite) {
    return { ok: false, error: "They are not in this workspace. An admin can invite them." };
  }

  const invited = await inviteMemberByEmail({
    workspaceId: input.workspaceId,
    email: input.email,
    role: "member",
    allowExisting: true,
    notify: false,
  });
  if (!invited.success || !invited.data) {
    return { ok: false, error: invited.error || "Invite failed" };
  }
  return {
    ok: true,
    userId: invited.data.userId || found.user.id,
    alreadyMember: invited.data.alreadyMember,
  };
}

export async function listItemMailLinks(workspaceId: string, itemId: string) {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];
  if (!(await itemInWorkspace(access.supabase, itemId, workspaceId))) return [];
  const { data } = await access.supabase
    .from("mail_links")
    .select("id, mail_message_id, mail_messages(subject, snippet, from_email)")
    .eq("workspace_id", workspaceId)
    .eq("item_id", itemId);
  return data || [];
}
