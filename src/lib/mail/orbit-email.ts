import { orbitBrandedEmailHtml, orbitBrandedEmailText } from "./branded-email";
import { appUrl } from "./crypto";
import type { MailWorkAction, MailWorkTargetType } from "./work-share";
import { mailWorkNoun } from "./work-share";

export const ORBIT_FROM_EMAIL = "ARYX Orbit <orbit@aryx.pro>";
export const ORBIT_FROM_ADDRESS = "orbit@aryx.pro";
export const ORBIT_WORK_TEMPLATE_ALIAS = "orbit-work-notice";

export function absoluteOrbitUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${appUrl()}${path}`;
}

export type OrbitWorkNotice = {
  eyebrow: string;
  headline: string;
  intro: string;
  actionLabel: string;
  actionUrl: string;
  subject: string;
  footnote?: string;
};

export function orbitWorkNotice(input: {
  action: MailWorkAction;
  targetType: MailWorkTargetType;
  name: string;
  url: string;
  fromName: string;
  workspaceName?: string;
}): OrbitWorkNotice {
  const noun = mailWorkNoun(input.targetType);
  const actionUrl = absoluteOrbitUrl(input.url);
  const workspace = input.workspaceName || "Orbit";

  if (input.action === "share") {
    return {
      eyebrow: "Shared",
      headline: `${input.name} was shared with you`,
      intro: `${input.fromName} shared the ${noun} “${input.name}” in ${workspace}. Open it in Orbit to review.`,
      actionLabel: `Open ${noun}`,
      actionUrl,
      subject: `Shared with you: ${input.name}`,
    };
  }

  if (input.action === "invite") {
    return {
      eyebrow: "Invitation",
      headline: `You’re invited to ${input.name}`,
      intro: `${input.fromName} invited you to the ${noun} “${input.name}” in ${workspace}. You can open it in Orbit now.`,
      actionLabel: `Open ${noun}`,
      actionUrl,
      subject: `Invited: ${input.name}`,
    };
  }

  return {
    eyebrow: "Assigned",
    headline: `You’ve been assigned ${input.name}`,
    intro: `${input.fromName} assigned you the ${noun} “${input.name}” in ${workspace}.`,
    actionLabel: `Open ${noun}`,
    actionUrl,
    subject: `Assigned: ${input.name}`,
  };
}

export function orbitWorkNoticeText(notice: OrbitWorkNotice): string {
  return orbitBrandedEmailText({
    title: notice.subject,
    eyebrow: notice.eyebrow,
    headline: notice.headline,
    intro: notice.intro,
    actionLabel: notice.actionLabel,
    actionUrl: notice.actionUrl,
    footnote: notice.footnote,
  });
}

export function orbitWorkNoticeHtml(notice: OrbitWorkNotice): string {
  return orbitBrandedEmailHtml({
    title: notice.subject,
    eyebrow: notice.eyebrow,
    headline: notice.headline,
    intro: notice.intro,
    actionLabel: notice.actionLabel,
    actionUrl: notice.actionUrl,
    footnote: notice.footnote,
  });
}

export function orbitWorkNoticeTemplateHtml(): string {
  return orbitBrandedEmailHtml(
    {
      title: "ARYX Orbit",
      eyebrow: "{{{EYEBROW}}}",
      headline: "{{{HEADLINE}}}",
      intro: "{{{INTRO}}}",
      actionLabel: "{{{ACTION_LABEL}}}",
      actionUrl: "{{{ACTION_LINK}}}",
      appUrl: "{{{APP_URL}}}",
    },
    { raw: true }
  );
}

export function orbitWorkNoticeTemplateText(): string {
  return [
    "{{{EYEBROW}}}",
    "",
    "{{{HEADLINE}}}",
    "",
    "{{{INTRO}}}",
    "",
    "{{{ACTION_LABEL}}}: {{{ACTION_LINK}}}",
    "",
    "Or paste this link into your browser:",
    "{{{ACTION_LINK}}}",
    "",
    "ARYX Orbit · {{{APP_URL}}}",
  ].join("\n");
}
