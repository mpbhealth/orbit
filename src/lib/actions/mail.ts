"use server";

import { itemInWorkspace, requireWorkspaceMember } from "@/lib/auth/tenant";
import { gmailConfigured, graphConfigured } from "@/lib/mail/accounts";
import { sendMailboxMessage } from "@/lib/mail/send";
import { syncGraphInbox } from "@/lib/mail/sync";
import { isOAuthReady } from "@/lib/workspace/app-secrets";
import type { ActionResult } from "./workspaces";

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
