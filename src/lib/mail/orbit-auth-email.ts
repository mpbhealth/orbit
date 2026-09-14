import { ARYX_BRAND } from "@/lib/aryx-brand";
import { hostingValue } from "@/lib/workspace/app-secrets";
import {
  orbitBrandedEmailHtml,
  orbitBrandedEmailText,
  type OrbitBrandedEmail,
} from "./branded-email";
import { appUrl } from "./crypto";
import {
  ORBIT_FROM_ADDRESS,
  ORBIT_FROM_EMAIL,
  orbitWorkNoticeTemplateHtml,
  orbitWorkNoticeTemplateText,
} from "./orbit-email";
import { postResendEmail } from "./resend";

export type OrbitAuthEmailKind =
  | "signup"
  | "recovery"
  | "magiclink"
  | "invite"
  | "email_change"
  | "email_change_new"
  | "reauthentication"
  | "welcome"
  | "password_updated";

export const ORBIT_AUTH_TEMPLATE_ALIAS: Record<OrbitAuthEmailKind, string> = {
  signup: "orbit-confirm-email",
  recovery: "orbit-reset-password",
  magiclink: "orbit-magic-link",
  invite: "orbit-invite",
  email_change: "orbit-email-change",
  email_change_new: "orbit-email-change",
  reauthentication: "orbit-reauthentication",
  welcome: "orbit-welcome",
  password_updated: "orbit-password-updated",
};

const IGNORE =
  "If you did not request this, you can ignore this email.";

export function orbitAuthEmailCopy(
  kind: OrbitAuthEmailKind,
  input?: { recipientName?: string }
): {
  subject: string;
  notice: OrbitBrandedEmail;
} {
  const name = input?.recipientName?.trim() || "there";

  switch (kind) {
    case "signup":
      return {
        subject: "Confirm your ARYX Orbit email",
        notice: {
          title: "Confirm your email",
          eyebrow: "Confirm email",
          headline: "Finish setting up ARYX Orbit",
          intro:
            "Confirm this email address to finish creating your ARYX Orbit account.",
          actionLabel: "Confirm email address",
          actionUrl: "{{{ACTION_LINK}}}",
        },
      };
    case "recovery":
      return {
        subject: "Reset your ARYX Orbit password",
        notice: {
          title: "Reset your password",
          eyebrow: "Password reset",
          headline: "Choose a new password",
          intro:
            "We received a request to reset your ARYX Orbit password. This link expires shortly and can be used once.",
          actionLabel: "Reset password",
          actionUrl: "{{{ACTION_LINK}}}",
          footnote: IGNORE,
        },
      };
    case "magiclink":
      return {
        subject: "Your ARYX Orbit sign-in link",
        notice: {
          title: "Sign in to ARYX Orbit",
          eyebrow: "Sign in",
          headline: "Use this one-time link",
          intro:
            "Follow the link to sign in to ARYX Orbit. It expires shortly and can be used once.",
          actionLabel: "Sign in",
          actionUrl: "{{{ACTION_LINK}}}",
          footnote: IGNORE,
        },
      };
    case "invite":
      return {
        subject: "You’re invited to ARYX Orbit",
        notice: {
          title: "You are invited",
          eyebrow: "Invitation",
          headline: "You have been invited",
          intro:
            "Accept this invitation to create your ARYX Orbit account and open the workspace.",
          actionLabel: "Accept invitation",
          actionUrl: "{{{ACTION_LINK}}}",
        },
      };
    case "email_change":
    case "email_change_new":
      return {
        subject: "Confirm your new ARYX Orbit email",
        notice: {
          title: "Confirm your new email",
          eyebrow: "Email change",
          headline: "Confirm your new email",
          intro:
            "Follow the link to confirm this address as your ARYX Orbit login email.",
          actionLabel: "Confirm new email",
          actionUrl: "{{{ACTION_LINK}}}",
          footnote: IGNORE,
        },
      };
    case "reauthentication":
      return {
        subject: "Your ARYX Orbit verification code",
        notice: {
          title: "Verification code",
          eyebrow: "Verify",
          headline: "Use this code to continue",
          intro:
            "Enter this one-time code in ARYX Orbit to confirm it’s you. It expires shortly.",
          otp: "{{{TOKEN}}}",
          footnote: IGNORE,
        },
      };
    case "welcome":
      return {
        subject: "Welcome to ARYX Orbit",
        notice: {
          title: "Welcome to ARYX Orbit",
          eyebrow: "Welcome",
          headline: "Your workspace is ready",
          intro: `Hi ${name}, your ARYX Orbit account is ready. Open Station to pick up the work that is already in motion.`,
          actionLabel: "Open Orbit",
          actionUrl: "{{{ACTION_LINK}}}",
        },
      };
    case "password_updated":
      return {
        subject: "Your ARYX Orbit password was updated",
        notice: {
          title: "Password updated",
          eyebrow: "Security notice",
          headline: "Password updated",
          intro: `Hi ${name}, your ARYX Orbit password was just changed. If this was you, you are all set.`,
          actionLabel: "Open Orbit",
          actionUrl: "{{{ACTION_LINK}}}",
          footnote:
            "If you did not make this change, reset your password immediately from the login page.",
        },
      };
  }
}

export function orbitAuthEmailHtml(
  kind: OrbitAuthEmailKind,
  vars: { actionUrl?: string; token?: string; recipientName?: string }
): string {
  const { notice } = orbitAuthEmailCopy(kind, vars);
  return orbitBrandedEmailHtml({
    ...notice,
    actionUrl: vars.actionUrl,
    otp: vars.token,
  });
}

export function orbitAuthEmailText(
  kind: OrbitAuthEmailKind,
  vars: { actionUrl?: string; token?: string; recipientName?: string }
): string {
  const { notice } = orbitAuthEmailCopy(kind, vars);
  return orbitBrandedEmailText({
    ...notice,
    actionUrl: vars.actionUrl,
    otp: vars.token,
  });
}

export function orbitAuthTemplateHtml(kind: OrbitAuthEmailKind): string {
  const { notice } = orbitAuthEmailCopy(kind, { recipientName: "{{{RECIPIENT_NAME}}}" });
  return orbitBrandedEmailHtml(
    {
      ...notice,
      appUrl: "{{{APP_URL}}}",
    },
    { raw: true }
  );
}

export function orbitConfirmationUrl(input: {
  tokenHash: string;
  type: string;
  redirectTo?: string;
}): string {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const params = new URLSearchParams({
    token: input.tokenHash,
    type: input.type,
  });
  if (input.redirectTo) params.set("redirect_to", input.redirectTo);
  return `${base}/auth/v1/verify?${params.toString()}`;
}

export type HostingEmailResult =
  | { sent: true; id?: string }
  | { sent: false; skipped?: boolean; reason: string };

export async function sendOrbitAuthEmail(input: {
  kind: OrbitAuthEmailKind;
  to: string;
  actionUrl?: string;
  token?: string;
  recipientName?: string;
  idempotency?: string;
}): Promise<HostingEmailResult> {
  const apiKey = hostingValue("resend_api_key");
  if (!apiKey) {
    return {
      sent: false,
      skipped: true,
      reason: "Orbit email is not set up. Add RESEND_API_KEY on hosting.",
    };
  }

  const { subject } = orbitAuthEmailCopy(input.kind, {
    recipientName: input.recipientName,
  });
  const actionUrl =
    input.actionUrl && !input.actionUrl.includes("{{{")
      ? input.actionUrl
      : `${appUrl()}/login`;
  const html = orbitAuthEmailHtml(input.kind, {
    actionUrl,
    token: input.token,
    recipientName: input.recipientName,
  });
  const text = orbitAuthEmailText(input.kind, {
    actionUrl,
    token: input.token,
    recipientName: input.recipientName,
  });
  const alias = ORBIT_AUTH_TEMPLATE_ALIAS[input.kind];
  const key =
    input.idempotency ||
    `orbit-auth:${input.kind}:${input.to}:${input.token || actionUrl}`;
  const from = hostingValue("digest_from_email") || ORBIT_FROM_EMAIL;

  const templated = await postResendEmail(apiKey, key, {
    from,
    to: input.to,
    subject,
    reply_to: ORBIT_FROM_ADDRESS,
    template: {
      id: alias,
      variables: {
        ACTION_LINK: actionUrl,
        APP_URL: appUrl(),
        TOKEN: input.token || "",
        RECIPIENT_NAME: input.recipientName || "there",
      },
    },
  });

  if (templated.ok) return { sent: true, id: templated.id };

  const fallback = await postResendEmail(apiKey, `${key}:html`, {
    from,
    to: input.to,
    subject,
    reply_to: ORBIT_FROM_ADDRESS,
    html,
    text,
  });
  if (!fallback.ok) return { sent: false, reason: fallback.reason };
  return { sent: true, id: fallback.id };
}

export type ResendTemplateDraft = {
  name: string;
  alias: string;
  subject: string;
  html: string;
  text: string;
  variables: Array<{
    key: string;
    type: "string";
    fallbackValue: string;
  }>;
};

export function orbitAuthTemplateDrafts(): ResendTemplateDraft[] {
  const kinds: Array<{
    kind: OrbitAuthEmailKind;
    name: string;
    alias: string;
  }> = [
    { kind: "signup", name: "Orbit — Confirm email", alias: "orbit-confirm-email" },
    { kind: "recovery", name: "Orbit — Reset password", alias: "orbit-reset-password" },
    { kind: "magiclink", name: "Orbit — Magic link", alias: "orbit-magic-link" },
    { kind: "invite", name: "Orbit — Invite", alias: "orbit-invite" },
    { kind: "email_change", name: "Orbit — Confirm email change", alias: "orbit-email-change" },
    {
      kind: "reauthentication",
      name: "Orbit — Verification code",
      alias: "orbit-reauthentication",
    },
    { kind: "welcome", name: "Orbit — Welcome", alias: "orbit-welcome" },
    {
      kind: "password_updated",
      name: "Orbit — Password updated",
      alias: "orbit-password-updated",
    },
  ];

  return kinds.map(({ kind, name, alias }) => {
    const { subject, notice } = orbitAuthEmailCopy(kind);
    return {
      name,
      alias,
      subject,
      html: orbitAuthTemplateHtml(kind),
      text: orbitBrandedEmailText({
        ...notice,
        appUrl: "{{{APP_URL}}}",
      }),
      variables: [
        {
          key: "ACTION_LINK",
          type: "string",
          fallbackValue: `${ARYX_BRAND.siteUrl}/login`,
        },
        { key: "APP_URL", type: "string", fallbackValue: ARYX_BRAND.siteUrl },
        { key: "TOKEN", type: "string", fallbackValue: "" },
        { key: "RECIPIENT_NAME", type: "string", fallbackValue: "there" },
      ],
    };
  });
}

export function orbitWorkNoticeTemplateDraft(): ResendTemplateDraft {
  return {
    name: "Orbit — Work notice",
    alias: "orbit-work-notice",
    subject: "Update from ARYX Orbit",
    html: orbitWorkNoticeTemplateHtml(),
    text: orbitWorkNoticeTemplateText(),
    variables: [
      { key: "EYEBROW", type: "string", fallbackValue: "Orbit" },
      { key: "HEADLINE", type: "string", fallbackValue: "You have an update in Orbit" },
      {
        key: "INTRO",
        type: "string",
        fallbackValue: "Open Orbit to see the work that was shared with you.",
      },
      { key: "ACTION_LABEL", type: "string", fallbackValue: "Open in Orbit" },
      { key: "ACTION_LINK", type: "string", fallbackValue: ARYX_BRAND.siteUrl },
      { key: "APP_URL", type: "string", fallbackValue: ARYX_BRAND.siteUrl },
    ],
  };
}

export function supabaseAuthTemplateHtml(kind: OrbitAuthEmailKind): string {
  const { notice } = orbitAuthEmailCopy(kind);
  if (kind === "reauthentication") {
    return orbitBrandedEmailHtml(
      {
        ...notice,
        otp: "{{ .Token }}",
        appUrl: ARYX_BRAND.siteUrl,
      },
      { raw: true }
    );
  }
  return orbitBrandedEmailHtml(
    {
      ...notice,
      actionUrl: "{{ .ConfirmationURL }}",
      appUrl: ARYX_BRAND.siteUrl,
    },
    { raw: true }
  );
}
