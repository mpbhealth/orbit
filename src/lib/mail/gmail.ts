import { getOAuthApp } from "@/lib/workspace/app-secrets";
import { appUrl } from "./crypto";
import { getAccountTokens, saveAccountTokens } from "./accounts";

const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";

/** Send-only until CASA + Google verification unlocks gmail.readonly. */
export const GMAIL_SCOPES = ["https://www.googleapis.com/auth/gmail.send", "email"];

export function gmailAuthorizeUrl(state: string, clientId: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${appUrl()}/api/mail/oauth/gmail/callback`,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${AUTH}?${params.toString()}`;
}

export async function exchangeGmailCode(code: string, workspaceId: string) {
  const app = await getOAuthApp(workspaceId, "gmail");
  if (!app) throw new Error("Gmail is not set up for this workspace");
  const body = new URLSearchParams({
    client_id: app.clientId,
    client_secret: app.clientSecret,
    code,
    redirect_uri: `${appUrl()}/api/mail/oauth/gmail/callback`,
    grant_type: "authorization_code",
  });
  const response = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new Error(`Gmail token exchange failed (${response.status})`);
  return response.json() as Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    id_token?: string;
  }>;
}

export function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  const [, payload] = idToken.split(".");
  if (!payload) return null;
  try {
    const json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      email?: string;
    };
    return json.email || null;
  } catch {
    return null;
  }
}

async function gmailAccessToken(accountId: string): Promise<string> {
  const packed = await getAccountTokens(accountId);
  if (!packed?.refreshToken && !packed?.accessToken) {
    throw new Error("Gmail is not connected");
  }
  const exp = packed.tokenExpiresAt ? new Date(packed.tokenExpiresAt).getTime() : 0;
  if (packed.accessToken && exp > Date.now() + 60_000) return packed.accessToken;
  if (!packed.refreshToken) {
    if (!packed.accessToken) throw new Error("Gmail token missing");
    return packed.accessToken;
  }
  const app = await getOAuthApp(packed.account.workspace_id, "gmail");
  if (!app) throw new Error("Gmail is not set up for this workspace");
  const body = new URLSearchParams({
    client_id: app.clientId,
    client_secret: app.clientSecret,
    refresh_token: packed.refreshToken,
    grant_type: "refresh_token",
  });
  const response = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new Error(`Gmail refresh failed (${response.status})`);
  const tokens = (await response.json()) as { access_token: string; expires_in: number };
  await saveAccountTokens(accountId, {
    accessToken: tokens.access_token,
    refreshToken: packed.refreshToken,
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
  });
  return tokens.access_token;
}

export async function sendGmail(accountId: string, input: {
  from: string;
  to: string;
  subject: string;
  text: string;
}) {
  const token = await gmailAccessToken(accountId);
  const raw = [
    `From: ${input.from}`,
    `To: ${input.to}`,
    `Subject: ${input.subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    input.text,
  ].join("\r\n");
  const encoded = Buffer.from(raw)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ raw: encoded }),
  });
  if (!response.ok) throw new Error(`Gmail send failed (${response.status})`);
  return response.json() as Promise<{ id?: string }>;
}
