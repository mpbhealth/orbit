import { createAdminClient } from "@/lib/supabase/server";
import { sendGmail } from "./gmail";
import { sendGraphMail } from "./graph";

export async function createMailboxDraft(input: {
  workspaceId: string;
  userId: string;
  accountId?: string;
  to: string;
  subject: string;
  text: string;
}) {
  const admin = await createAdminClient();
  const account = await resolveAccount(admin, input);
  if (!account) {
    return { error: "No connected mailbox. Connect Outlook first (Gmail is send-only after connect)." };
  }

  const providerId = `draft:${crypto.randomUUID()}`;
  const { data, error } = await admin
    .from("mail_messages")
    .insert({
      account_id: account.id,
      workspace_id: input.workspaceId,
      provider_message_id: providerId,
      subject: input.subject,
      snippet: input.text.slice(0, 180),
      to_emails: [input.to],
      folder: "drafts",
      is_draft: true,
      body_text: input.text,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message || "Could not create draft" };
  }

  return { draftId: data.id, accountId: account.id, provider: account.provider };
}

export async function sendMailboxMessage(input: {
  workspaceId: string;
  userId: string;
  accountId?: string;
  to: string;
  subject: string;
  text: string;
  draftId?: string;
}) {
  const admin = await createAdminClient();
  const account = await resolveAccount(admin, input);
  if (!account) {
    return { success: false as const, error: "No connected mailbox" };
  }

  if (account.provider === "graph") {
    await sendGraphMail(account.id, input);
  } else {
    await sendGmail(account.id, {
      from: account.email,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
  }

  const providerId = input.draftId || `sent:${crypto.randomUUID()}`;
  if (input.draftId) {
    await admin
      .from("mail_messages")
      .update({
        is_draft: false,
        folder: "sent",
        sent_at: new Date().toISOString(),
        body_text: input.text,
        subject: input.subject,
      })
      .eq("id", input.draftId)
      .eq("workspace_id", input.workspaceId)
      .eq("account_id", account.id);
  } else {
    await admin.from("mail_messages").insert({
      account_id: account.id,
      workspace_id: input.workspaceId,
      provider_message_id: providerId,
      subject: input.subject,
      snippet: input.text.slice(0, 180),
      to_emails: [input.to],
      folder: "sent",
      is_draft: false,
      body_text: input.text,
      sent_at: new Date().toISOString(),
    });
  }

  return { success: true as const, provider: account.provider };
}

async function resolveAccount(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  input: { workspaceId: string; userId: string; accountId?: string }
) {
  if (input.accountId) {
    const { data } = await admin
      .from("mail_accounts")
      .select("id, provider, email, status")
      .eq("id", input.accountId)
      .eq("user_id", input.userId)
      .eq("workspace_id", input.workspaceId)
      .maybeSingle();
    return data?.status === "connected" ? data : null;
  }

  const { data } = await admin
    .from("mail_accounts")
    .select("id, provider, email, status")
    .eq("user_id", input.userId)
    .eq("workspace_id", input.workspaceId)
    .eq("status", "connected")
    .order("provider")
    .limit(1)
    .maybeSingle();
  return data;
}
