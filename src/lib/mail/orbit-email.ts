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
  return [
    notice.intro,
    "",
    `${notice.actionLabel}:`,
    notice.actionUrl,
  ].join("\n");
}

export function orbitWorkNoticeHtml(notice: OrbitWorkNotice): string {
  const app = appUrl();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${escapeHtml(notice.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F9FB;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F7F9FB">
  <tr>
    <td align="center" style="padding-top:40px;padding-bottom:40px;padding-left:16px;padding-right:16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
        <tr>
          <td bgcolor="#0B0B0D" style="background-color:#0B0B0D;padding-top:22px;padding-bottom:22px;padding-left:32px;padding-right:32px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-right:14px;" valign="middle">
                  <img src="https://orbit.aryx.pro/brand/aryx-mark.png" width="40" height="40" border="0" alt="ARYX" style="display:block;width:40px;height:40px;border:0;">
                </td>
                <td valign="middle">
                  <p style="margin:0;font-family:Georgia,Times,'Times New Roman',serif;font-size:13px;line-height:18px;letter-spacing:2px;text-transform:uppercase;color:#FFC300;">ARYX</p>
                  <p style="margin-top:4px;margin-bottom:0;margin-left:0;margin-right:0;font-family:Arial,Helvetica,sans-serif;font-size:18px;line-height:24px;font-weight:700;color:#F7F9FB;">Orbit</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding-top:36px;padding-bottom:36px;padding-left:32px;padding-right:32px;">
            <p style="margin-top:0;margin-bottom:8px;margin-left:0;margin-right:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:16px;letter-spacing:1.6px;text-transform:uppercase;color:#FF5A1F;">${escapeHtml(notice.eyebrow)}</p>
            <h1 style="margin-top:0;margin-bottom:16px;margin-left:0;margin-right:0;font-family:Georgia,Times,'Times New Roman',serif;font-size:28px;line-height:36px;font-weight:400;color:#1A1410;">${escapeHtml(notice.headline)}</h1>
            <p style="margin-top:0;margin-bottom:28px;margin-left:0;margin-right:0;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;color:#5C564C;">${escapeHtml(notice.intro)}</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td bgcolor="#FF5A1F" style="background-color:#FF5A1F;border-radius:8px;">
                  <a href="${escapeHtml(notice.actionUrl)}" style="display:inline-block;padding-top:14px;padding-bottom:14px;padding-left:24px;padding-right:24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:20px;font-weight:700;color:#FFFFFF;text-decoration:none;">${escapeHtml(notice.actionLabel)}</a>
                </td>
              </tr>
            </table>
            <p style="margin-top:28px;margin-bottom:0;margin-left:0;margin-right:0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#8A8478;">Or paste this link into your browser:<br>
            <a href="${escapeHtml(notice.actionUrl)}" style="color:#FF5A1F;word-break:break-all;text-decoration:underline;">${escapeHtml(notice.actionUrl)}</a></p>
          </td>
        </tr>
        <tr>
          <td style="padding-top:20px;padding-bottom:8px;padding-left:8px;padding-right:8px;">
            <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#8A8478;text-align:center;">ARYX Orbit &middot; <a href="${escapeHtml(app)}" style="color:#8A8478;text-decoration:underline;">${escapeHtml(app)}</a></p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
