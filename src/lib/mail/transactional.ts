import { createAdminClient } from "@/lib/supabase/server";
import { resolveAppSecret } from "@/lib/workspace/app-secrets";
import { appUrl } from "./crypto";
import {
  ORBIT_FROM_ADDRESS,
  ORBIT_FROM_EMAIL,
  ORBIT_WORK_TEMPLATE_ALIAS,
  absoluteOrbitUrl,
  orbitWorkNoticeHtml,
  orbitWorkNoticeText,
  type OrbitWorkNotice,
} from "./orbit-email";
import { postResendEmail } from "./resend";

export type TransactionalTemplate =
  | "digest"
  | "assignment"
  | "mention"
  | "due_soon"
  | "invite"
  | "assistant_update"
  | "work_share"
  | "work_invite"
  | "work_assign";

export type TransactionalSendInput = {
  workspaceId: string;
  template: TransactionalTemplate;
  entityId: string;
  userId: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  skipPreference?: boolean;
  notice?: OrbitWorkNotice;
};

export type TransactionalSendResult =
  | { sent: true; id?: string; skipped?: false }
  | { sent: false; reason: string; skipped?: boolean };

export const UNCONFIGURED_ORBIT_EMAIL =
  "Orbit email is not set up. Add the Resend key under Inbox settings.";

export function unconfiguredTransactionalEmail(): Extract<
  TransactionalSendResult,
  { sent: false }
> {
  return { sent: false, skipped: true, reason: UNCONFIGURED_ORBIT_EMAIL };
}

export function warningIfEmailNotSent(
  result: TransactionalSendResult
): string | undefined {
  return result.sent ? undefined : result.reason;
}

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
    return unconfiguredTransactionalEmail();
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

  if (!input.skipPreference) {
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
  }

  const from =
    (await resolveAppSecret(input.workspaceId, "digest_from_email")) || ORBIT_FROM_EMAIL;
  const html = input.html || (input.notice ? orbitWorkNoticeHtml(input.notice) : undefined);
  const text = input.notice ? orbitWorkNoticeText(input.notice) : input.text;

  const sent = input.notice
    ? await postResendEmail(apiKey, key, {
        from,
        to: input.to,
        subject: input.subject,
        reply_to: ORBIT_FROM_ADDRESS,
        template: {
          id: ORBIT_WORK_TEMPLATE_ALIAS,
          variables: {
            EYEBROW: input.notice.eyebrow,
            HEADLINE: input.notice.headline,
            INTRO: input.notice.intro,
            ACTION_LABEL: input.notice.actionLabel,
            ACTION_LINK: input.notice.actionUrl,
            APP_URL: appUrl(),
          },
        },
      })
    : await postResendEmail(apiKey, key, {
        from,
        to: input.to,
        subject: input.subject,
        reply_to: ORBIT_FROM_ADDRESS,
        text,
        html,
      });

  if (!sent.ok && input.notice) {
    const fallback = await postResendEmail(apiKey, `${key}:html`, {
      from,
      to: input.to,
      subject: input.subject,
      reply_to: ORBIT_FROM_ADDRESS,
      text,
      html,
    });
    if (!fallback.ok) return { sent: false, reason: fallback.reason };
    return finishLedger(admin, input, key, fallback.id);
  }

  if (!sent.ok) return { sent: false, reason: sent.reason };
  return finishLedger(admin, input, key, sent.id);
}

export async function sendOrbitWorkEmail(input: {
  workspaceId: string;
  template: Extract<
    TransactionalTemplate,
    "work_share" | "work_invite" | "work_assign" | "invite" | "assignment" | "mention" | "due_soon" | "digest" | "assistant_update"
  >;
  entityId: string;
  userId: string;
  to: string;
  notice: OrbitWorkNotice;
  skipPreference?: boolean;
}): Promise<TransactionalSendResult> {
  return sendTransactionalEmail({
    workspaceId: input.workspaceId,
    template: input.template,
    entityId: input.entityId,
    userId: input.userId,
    to: input.to,
    subject: input.notice.subject,
    text: orbitWorkNoticeText(input.notice),
    html: orbitWorkNoticeHtml(input.notice),
    notice: input.notice,
    skipPreference: input.skipPreference,
  });
}

async function finishLedger(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  input: TransactionalSendInput,
  key: string,
  providerId?: string
): Promise<TransactionalSendResult> {
  const { error } = await admin.from("transactional_email_ledger").insert({
    idempotency_key: key,
    workspace_id: input.workspaceId,
    template: input.template,
    entity_id: input.entityId,
    user_id: input.userId,
    provider_id: providerId ?? null,
  });

  if (error?.code === "23505") {
    return { sent: false, skipped: true, reason: "already_sent" };
  }

  return { sent: true, id: providerId };
}

export async function notifyAssignmentEmail(input: {
  workspaceId: string;
  userId: string;
  itemId: string;
  itemName: string;
  boardName: string;
  boardId?: string;
  assignedByName: string;
}): Promise<void> {
  const admin = await createAdminClient();
  const { data } = await admin.auth.admin.getUserById(input.userId);
  const to = data.user?.email;
  if (!to) return;

  const actionUrl = input.boardId
    ? absoluteOrbitUrl(`/workspaces/${input.workspaceId}/boards/${input.boardId}?item=${input.itemId}`)
    : absoluteOrbitUrl(`/workspaces/${input.workspaceId}`);

  await sendOrbitWorkEmail({
    workspaceId: input.workspaceId,
    template: "assignment",
    entityId: input.itemId,
    userId: input.userId,
    to,
    notice: {
      eyebrow: "Assigned",
      headline: `You’ve been assigned ${input.itemName}`,
      intro: `${input.assignedByName} assigned you “${input.itemName}” on ${input.boardName}.`,
      actionLabel: "Open task",
      actionUrl,
      subject: `Assigned: ${input.itemName}`,
    },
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

  const actionUrl = input.itemId
    ? absoluteOrbitUrl(`/workspaces/${input.workspaceId}`)
    : input.channelId
      ? absoluteOrbitUrl(`/workspaces/${input.workspaceId}/messages`)
      : absoluteOrbitUrl(`/workspaces/${input.workspaceId}`);
  const intro =
    input.snippet ||
    `${input.mentionedByName} mentioned you${input.itemName ? ` on ${input.itemName}` : ""}.`;

  await sendOrbitWorkEmail({
    workspaceId: input.workspaceId,
    template: "mention",
    entityId: input.itemId || input.channelId || "mention",
    userId: input.userId,
    to,
    notice: {
      eyebrow: "Mention",
      headline: `${input.mentionedByName} mentioned you`,
      intro,
      actionLabel: "Open Orbit",
      actionUrl,
      subject: `${input.mentionedByName} mentioned you in Orbit`,
    },
  });
}

export async function notifyDueSoonEmail(input: {
  workspaceId: string;
  userId: string;
  itemId: string;
  itemName: string;
  boardId: string;
  boardName: string;
  dueDate?: string;
}): Promise<void> {
  const admin = await createAdminClient();
  const { data } = await admin.auth.admin.getUserById(input.userId);
  const to = data.user?.email;
  if (!to) return;

  const when = input.dueDate ? ` (due ${input.dueDate})` : "";
  await sendOrbitWorkEmail({
    workspaceId: input.workspaceId,
    template: "due_soon",
    entityId: `${input.itemId}:${input.dueDate || "soon"}`,
    userId: input.userId,
    to,
    notice: {
      eyebrow: "Due soon",
      headline: `${input.itemName} is due soon`,
      intro: `“${input.itemName}” on ${input.boardName}${when} needs a look before it slips.`,
      actionLabel: "Open task",
      actionUrl: absoluteOrbitUrl(
        `/workspaces/${input.workspaceId}/boards/${input.boardId}?item=${input.itemId}`
      ),
      subject: `Due soon: ${input.itemName}`,
    },
  });
}

export async function notifyInviteEmail(input: {
  workspaceId: string;
  workspaceName: string;
  userId?: string;
  to?: string;
  role: string;
  actionUrl?: string;
  pending?: boolean;
  entityId?: string;
}): Promise<TransactionalSendResult> {
  let to = input.to;
  if (!to && input.userId) {
    const admin = await createAdminClient();
    const { data } = await admin.auth.admin.getUserById(input.userId);
    to = data.user?.email;
  }
  if (!to) return { sent: false, reason: "User has no email" };

  const actionUrl =
    input.actionUrl || absoluteOrbitUrl(`/workspaces/${input.workspaceId}`);

  return sendOrbitWorkEmail({
    workspaceId: input.workspaceId,
    template: "invite",
    entityId: input.entityId || input.userId || to,
    userId: input.userId || "pending-invite",
    to,
    skipPreference: input.pending,
    notice: {
      eyebrow: "Invitation",
      headline: input.pending
        ? `You’re invited to ${input.workspaceName}`
        : `You’ve been added to ${input.workspaceName}`,
      intro: input.pending
        ? `Sign in to ARYX Accounts with this email and open Orbit to accept ${input.role} access to ${input.workspaceName}.`
        : `You now have ${input.role} access to ${input.workspaceName} in Orbit.`,
      actionLabel: input.pending ? "Accept invitation" : "Open Orbit",
      actionUrl,
      subject: input.pending
        ? `You’re invited to ${input.workspaceName}`
        : `You’ve been added to ${input.workspaceName}`,
    },
  });
}
