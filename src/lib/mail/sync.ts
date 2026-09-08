import { createAdminClient } from "@/lib/supabase/server";
import { createGraphSubscription, listGraphInbox, renewGraphSubscription } from "./graph";

export async function syncGraphInbox(accountId: string, workspaceId: string) {
  const admin = await createAdminClient();
  const { data: account } = await admin
    .from("mail_accounts")
    .select("id")
    .eq("id", accountId)
    .eq("workspace_id", workspaceId)
    .maybeSingle();
  if (!account) return { count: 0 };

  const messages = await listGraphInbox(accountId);

  for (const message of messages) {
    await admin.from("mail_messages").upsert(
      {
        account_id: accountId,
        workspace_id: workspaceId,
        provider_message_id: message.id,
        thread_id: message.conversationId || null,
        subject: message.subject || null,
        snippet: message.bodyPreview || null,
        from_email: message.from?.emailAddress?.address || null,
        from_name: message.from?.emailAddress?.name || null,
        to_emails: (message.toRecipients || [])
          .map((r) => r.emailAddress?.address)
          .filter((address): address is string => Boolean(address)),
        folder: "inbox",
        is_read: Boolean(message.isRead),
        has_attachments: Boolean(message.hasAttachments),
        body_html: message.body?.contentType === "html" ? message.body.content || null : null,
        body_text: message.body?.contentType === "text" ? message.body.content || null : message.bodyPreview || null,
        received_at: message.receivedDateTime || null,
        sent_at: message.sentDateTime || null,
      },
      { onConflict: "account_id,provider_message_id" }
    );
  }

  await admin
    .from("mail_accounts")
    .update({ last_sync_at: new Date().toISOString(), last_error: null })
    .eq("id", accountId)
    .eq("workspace_id", workspaceId);

  return { count: messages.length };
}

export async function ensureGraphSubscription(accountId: string) {
  const admin = await createAdminClient();
  const { data: account } = await admin
    .from("mail_accounts")
    .select("subscription_id, subscription_expires_at")
    .eq("id", accountId)
    .maybeSingle();

  const exp = account?.subscription_expires_at
    ? new Date(account.subscription_expires_at).getTime()
    : 0;
  const needsRenew = !account?.subscription_id || exp < Date.now() + 3 * 24 * 60 * 60 * 1000;

  if (!needsRenew) return;

  const next = account?.subscription_id
    ? await renewGraphSubscription(accountId, account.subscription_id)
    : await createGraphSubscription(accountId);

  await admin
    .from("mail_accounts")
    .update({
      subscription_id: next.id,
      subscription_expires_at: next.expiresAt?.toISOString() ?? null,
    })
    .eq("id", accountId);
}

export async function renewExpiringSubscriptions() {
  const admin = await createAdminClient();
  const cutoff = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const { data: accounts } = await admin
    .from("mail_accounts")
    .select("id")
    .eq("provider", "graph")
    .eq("status", "connected")
    .or(`subscription_id.is.null,subscription_expires_at.lt.${cutoff}`);

  let renewed = 0;
  for (const account of accounts || []) {
    try {
      await ensureGraphSubscription(account.id);
      renewed += 1;
    } catch (error) {
      await admin
        .from("mail_accounts")
        .update({ last_error: error instanceof Error ? error.message : "renew failed" })
        .eq("id", account.id);
    }
  }
  return { renewed };
}
