import { createAdminClient } from "@/lib/supabase/server";
import { resolveAppSecret } from "@/lib/workspace/app-secrets";

export type TransactionalTemplate =
  | "digest"
  | "assignment"
  | "mention"
  | "due_soon"
  | "invite"
  | "assistant_update";

export type TransactionalSendInput = {
  workspaceId: string;
  template: TransactionalTemplate;
  entityId: string;
  userId: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type TransactionalSendResult =
  | { sent: true; id?: string; skipped?: false }
  | { sent: false; reason: string; skipped?: boolean };

function idempotencyKey(input: TransactionalSendInput): string {
  return `resend:${input.workspaceId}:${input.template}:${input.entityId}:${input.userId}`;
}

function prefColumn(template: TransactionalTemplate): keyof {
  email_digest: boolean;
  email_assignment: boolean;
  email_mention: boolean;
  email_due_soon: boolean;
  email_invite: boolean;
} | null {
  switch (template) {
    case "digest":
      return "email_digest";
    case "assignment":
      return "email_assignment";
    case "mention":
      return "email_mention";
    case "due_soon":
      return "email_due_soon";
    case "invite":
      return "email_invite";
    default:
      return null;
  }
}

export async function sendTransactionalEmail(
  input: TransactionalSendInput
): Promise<TransactionalSendResult> {
  const apiKey = await resolveAppSecret(input.workspaceId, "resend_api_key");
  if (!apiKey) {
    return { sent: false, reason: "Orbit email is not set up" };
  }

  const admin = await createAdminClient();
  const key = idempotencyKey(input);

  const { data: existing } = await admin
    .from("transactional_email_ledger")
    .select("idempotency_key")
    .eq("idempotency_key", key)
    .maybeSingle();

  if (existing) {
    return { sent: false, skipped: true, reason: "already_sent" };
  }

  const column = prefColumn(input.template);
  if (column) {
    const { data: prefs } = await admin
      .from("user_notification_prefs")
      .select("email_digest, email_assignment, email_mention, email_due_soon, email_invite")
      .eq("user_id", input.userId)
      .eq("workspace_id", input.workspaceId)
      .maybeSingle();

    const allowed =
      prefs?.[column] ??
      (column === "email_digest" || column === "email_invite");
    if (!allowed) {
      return { sent: false, skipped: true, reason: "pref_disabled" };
    }
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from:
        (await resolveAppSecret(input.workspaceId, "digest_from_email")) ||
        "ARYX Orbit <orbit@aryx.pro>",
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });

  if (!response.ok) {
    return { sent: false, reason: `resend ${response.status}` };
  }

  const payload = (await response.json().catch(() => ({}))) as { id?: string };

  const { error } = await admin.from("transactional_email_ledger").insert({
    idempotency_key: key,
    workspace_id: input.workspaceId,
    template: input.template,
    entity_id: input.entityId,
    user_id: input.userId,
    provider_id: payload.id ?? null,
  });

  if (error?.code === "23505") {
    return { sent: false, skipped: true, reason: "already_sent" };
  }

  return { sent: true, id: payload.id };
}

export async function notifyAssignmentEmail(input: {
  workspaceId: string;
  userId: string;
  itemId: string;
  itemName: string;
  boardName: string;
  assignedByName: string;
}): Promise<void> {
  const admin = await createAdminClient();
  const { data } = await admin.auth.admin.getUserById(input.userId);
  const to = data.user?.email;
  if (!to) return;

  await sendTransactionalEmail({
    workspaceId: input.workspaceId,
    template: "assignment",
    entityId: input.itemId,
    userId: input.userId,
    to,
    subject: `Assigned: ${input.itemName}`,
    text: `${input.assignedByName} assigned you “${input.itemName}” on ${input.boardName}.`,
  });
}

export async function notifyMentionEmail(input: {
  workspaceId: string;
  userId: string;
  itemId?: string;
  itemName?: string;
  mentionedByName: string;
  snippet: string;
  channelId?: string;
}): Promise<void> {
  const admin = await createAdminClient();
  const { data } = await admin.auth.admin.getUserById(input.userId);
  const to = data.user?.email;
  if (!to) return;

  await sendTransactionalEmail({
    workspaceId: input.workspaceId,
    template: "mention",
    entityId: input.itemId || input.channelId || "mention",
    userId: input.userId,
    to,
    subject: `${input.mentionedByName} mentioned you in Orbit`,
    text: input.snippet || `${input.mentionedByName} mentioned you${input.itemName ? ` on ${input.itemName}` : ""}.`,
  });
}

export async function notifyInviteEmail(input: {
  workspaceId: string;
  workspaceName: string;
  userId: string;
  role: string;
}): Promise<void> {
  const admin = await createAdminClient();
  const { data } = await admin.auth.admin.getUserById(input.userId);
  const to = data.user?.email;
  if (!to) return;

  await sendTransactionalEmail({
    workspaceId: input.workspaceId,
    template: "invite",
    entityId: input.userId,
    userId: input.userId,
    to,
    subject: `You’ve been added to ${input.workspaceName}`,
    text: `You now have ${input.role} access to ${input.workspaceName} in Orbit.`,
  });
}
