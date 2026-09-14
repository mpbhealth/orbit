import { ARYX_BRAND } from "@/lib/aryx-brand";
import { appUrl } from "./crypto";

const C = ARYX_BRAND.colors;
const MARK = `https://orbit.aryx.pro${ARYX_BRAND.logo.markSrc}`;
const FONT =
  "Arial,Helvetica,sans-serif";
const DISPLAY =
  "'Inter Tight',Arial,Helvetica,sans-serif";

export type OrbitBrandedEmail = {
  title: string;
  eyebrow: string;
  headline: string;
  intro: string;
  actionLabel?: string;
  actionUrl?: string;
  footnote?: string;
  otp?: string;
  appUrl?: string;
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function prepare(value: string, raw: boolean): string {
  return raw ? value : escapeHtml(value);
}

export function orbitBrandedEmailText(input: OrbitBrandedEmail): string {
  const app = input.appUrl || appUrl();
  const lines = [input.headline, "", input.intro];
  if (input.otp) {
    lines.push("", `Code: ${input.otp}`);
  }
  if (input.actionLabel && input.actionUrl) {
    lines.push("", `${input.actionLabel}:`, input.actionUrl);
  }
  if (input.footnote) {
    lines.push("", input.footnote);
  }
  lines.push(
    "",
    `${ARYX_BRAND.chromeName} · ${app}`,
    `Privacy: ${ARYX_BRAND.legal.privacy}`,
    `Terms: ${ARYX_BRAND.legal.terms}`
  );
  return lines.join("\n");
}

export function orbitBrandedEmailHtml(
  input: OrbitBrandedEmail,
  options?: { raw?: boolean }
): string {
  const raw = options?.raw === true;
  const app = input.appUrl || appUrl();
  const title = prepare(input.title, raw);
  const eyebrow = prepare(input.eyebrow, raw);
  const headline = prepare(input.headline, raw);
  const intro = prepare(input.intro, raw);
  const actionLabel = input.actionLabel ? prepare(input.actionLabel, raw) : "";
  const actionUrl = input.actionUrl ? prepare(input.actionUrl, raw) : "";
  const footnote = input.footnote ? prepare(input.footnote, raw) : "";
  const otp = input.otp ? prepare(input.otp, raw) : "";
  const appHref = prepare(app, raw);
  const privacy = prepare(ARYX_BRAND.legal.privacy, raw);
  const terms = prepare(ARYX_BRAND.legal.terms, raw);
  const contact = prepare(ARYX_BRAND.legal.contact, raw);

  const button =
    actionLabel && actionUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td bgcolor="${C.brandOrange}" style="background-color:${C.brandOrange};border-radius:8px;">
                  <a href="${actionUrl}" style="display:inline-block;padding-top:14px;padding-bottom:14px;padding-left:24px;padding-right:24px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:700;color:#FFFFFF;text-decoration:none;">${actionLabel}</a>
                </td>
              </tr>
            </table>`
      : "";

  const otpBlock = otp
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:28px;">
              <tr>
                <td bgcolor="${C.softWhite}" align="center" style="background-color:${C.softWhite};border-radius:8px;padding-top:18px;padding-bottom:18px;padding-left:16px;padding-right:16px;">
                  <p style="margin:0;font-family:'JetBrains Mono',Consolas,Monaco,monospace;font-size:28px;line-height:34px;letter-spacing:6px;font-weight:700;color:${C.ink};">${otp}</p>
                </td>
              </tr>
            </table>`
      : "";

  const linkFallback =
    actionUrl
      ? `<p style="margin-top:28px;margin-bottom:0;margin-left:0;margin-right:0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.mute};">Or paste this link into your browser:<br>
            <a href="${actionUrl}" style="color:${C.brandOrange};word-break:break-all;text-decoration:underline;">${actionUrl}</a></p>`
      : "";

  const footnoteBlock = footnote
    ? `<p style="margin-top:28px;margin-bottom:0;margin-left:0;margin-right:0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.mute};">${footnote}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:${C.softWhite};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.softWhite}">
  <tr>
    <td align="center" style="padding-top:40px;padding-bottom:40px;padding-left:16px;padding-right:16px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
        <tr>
          <td bgcolor="${C.ink}" style="background-color:${C.ink};padding-top:22px;padding-bottom:22px;padding-left:32px;padding-right:32px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding-right:14px;" valign="middle">
                  <img src="${MARK}" width="40" height="40" border="0" alt="ARYX" style="display:block;width:40px;height:40px;border:0;">
                </td>
                <td valign="middle">
                  <p style="margin:0;font-family:${DISPLAY};font-size:13px;line-height:18px;letter-spacing:2px;text-transform:uppercase;color:${C.solarYellow};">ARYX</p>
                  <p style="margin-top:4px;margin-bottom:0;margin-left:0;margin-right:0;font-family:${DISPLAY};font-size:18px;line-height:24px;font-weight:700;color:${C.softWhite};">Orbit</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding-top:0;padding-bottom:0;padding-left:0;padding-right:0;font-size:0;line-height:0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="33%" height="4" bgcolor="${C.burntOrange}" style="background-color:${C.burntOrange};font-size:0;line-height:0;height:4px;">&nbsp;</td>
                <td width="34%" height="4" bgcolor="${C.brandOrange}" style="background-color:${C.brandOrange};font-size:0;line-height:0;height:4px;">&nbsp;</td>
                <td width="33%" height="4" bgcolor="${C.solarYellow}" style="background-color:${C.solarYellow};font-size:0;line-height:0;height:4px;">&nbsp;</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td bgcolor="#FFFFFF" style="background-color:#FFFFFF;padding-top:36px;padding-bottom:36px;padding-left:32px;padding-right:32px;">
            <p style="margin-top:0;margin-bottom:8px;margin-left:0;margin-right:0;font-family:${FONT};font-size:12px;line-height:16px;letter-spacing:1.6px;text-transform:uppercase;color:${C.brandOrange};">${eyebrow}</p>
            <h1 style="margin-top:0;margin-bottom:16px;margin-left:0;margin-right:0;font-family:${DISPLAY};font-size:28px;line-height:36px;font-weight:600;color:${C.ink};">${headline}</h1>
            <p style="margin-top:0;margin-bottom:28px;margin-left:0;margin-right:0;font-family:${FONT};font-size:16px;line-height:24px;color:${C.graphite};">${intro}</p>
            ${otpBlock}
            ${button}
            ${linkFallback}
            ${footnoteBlock}
          </td>
        </tr>
        <tr>
          <td style="padding-top:20px;padding-bottom:8px;padding-left:8px;padding-right:8px;">
            <p style="margin-top:0;margin-bottom:8px;margin-left:0;margin-right:0;font-family:${FONT};font-size:12px;line-height:18px;color:${C.mute};text-align:center;">${escapeHtml(ARYX_BRAND.chromeName)} &middot; <a href="${appHref}" style="color:${C.mute};text-decoration:underline;">${appHref}</a></p>
            <p style="margin:0;font-family:${FONT};font-size:12px;line-height:18px;color:${C.mute};text-align:center;"><a href="${privacy}" style="color:${C.mute};text-decoration:underline;">Privacy</a> &nbsp;&middot;&nbsp; <a href="${terms}" style="color:${C.mute};text-decoration:underline;">Terms</a> &nbsp;&middot;&nbsp; <a href="${contact}" style="color:${C.mute};text-decoration:underline;">Contact</a></p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}
