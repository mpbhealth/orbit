import { getOAuthApp } from "@/lib/workspace/app-secrets";
import { appUrl } from "./crypto";
import { getAccountTokens, saveAccountTokens } from "./accounts";

const AUTH = "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
const TOKEN = "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const GRAPH = "https://graph.microsoft.com/v1.0";

export const GRAPH_SCOPES = ["offline_access", "User.Read", "Mail.Read", "Mail.Send"];

export function graphAuthorizeUrl(state: string, clientId: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: `${appUrl()}/api/mail/oauth/graph/callback`,
    response_mode: "query",
    scope: GRAPH_SCOPES.join(" "),
    state,
  });
  return `${AUTH}?${params.toString()}`;
}

export async function exchangeGraphCode(code: string, workspaceId: string) {
  const app = await getOAuthApp(workspaceId, "graph");
  if (!app) throw new Error("Outlook is not set up for this workspace");
  const body = new URLSearchParams({
    client_id: app.clientId,
    client_secret: app.clientSecret,
    code,
    redirect_uri: `${appUrl()}/api/mail/oauth/graph/callback`,
    grant_type: "authorization_code",
  });
  const response = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    throw new Error(`Graph token exchange failed (${response.status})`);
  }
  return response.json() as Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope?: string;
  }>;
}

export async function graphMe(accessToken: string) {
  const response = await fetch(`${GRAPH}/me?$select=mail,userPrincipalName,displayName`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error("Graph /me failed");
  return response.json() as Promise<{ mail?: string; userPrincipalName?: string }>;
}

async function graphAccessToken(accountId: string): Promise<string> {
  const packed = await getAccountTokens(accountId);
  if (!packed?.refreshToken && !packed?.accessToken) {
    throw new Error("Mailbox is not connected");
  }
  const exp = packed.tokenExpiresAt ? new Date(packed.tokenExpiresAt).getTime() : 0;
  if (packed.accessToken && exp > Date.now() + 60_000) {
    return packed.accessToken;
  }
  if (!packed.refreshToken) {
    if (!packed.accessToken) throw new Error("Mailbox token missing");
    return packed.accessToken;
  }
  const app = await getOAuthApp(packed.account.workspace_id, "graph");
  if (!app) throw new Error("Outlook is not set up for this workspace");
  const body = new URLSearchParams({
    client_id: app.clientId,
    client_secret: app.clientSecret,
    refresh_token: packed.refreshToken,
    grant_type: "refresh_token",
    scope: GRAPH_SCOPES.join(" "),
  });
  const response = await fetch(TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) throw new Error(`Graph refresh failed (${response.status})`);
  const tokens = (await response.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };
  await saveAccountTokens(accountId, {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token || packed.refreshToken,
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
  });
  return tokens.access_token;
}

export type GraphMessage = {
  id: string;
  conversationId?: string;
  subject?: string;
  bodyPreview?: string;
  from?: { emailAddress?: { address?: string; name?: string } };
  toRecipients?: { emailAddress?: { address?: string } }[];
  receivedDateTime?: string;
  sentDateTime?: string;
  isRead?: boolean;
  hasAttachments?: boolean;
  body?: { content?: string; contentType?: string };
};

export async function listGraphInbox(accountId: string, top = 25): Promise<GraphMessage[]> {
  const token = await graphAccessToken(accountId);
  const response = await fetch(
    `${GRAPH}/me/mailFolders/inbox/messages?$top=${top}&$select=id,conversationId,subject,bodyPreview,from,toRecipients,receivedDateTime,sentDateTime,isRead,hasAttachments,body`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!response.ok) throw new Error(`Graph inbox failed (${response.status})`);
  const payload = (await response.json()) as { value?: GraphMessage[] };
  return payload.value || [];
}

export async function sendGraphMail(accountId: string, input: {
  to: string;
  subject: string;
  text: string;
}) {
  const token = await graphAccessToken(accountId);
  const response = await fetch(`${GRAPH}/me/sendMail`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: {
        subject: input.subject,
        body: { contentType: "Text", content: input.text },
        toRecipients: [{ emailAddress: { address: input.to } }],
      },
    }),
  });
  if (!response.ok) {
    throw new Error(`Graph send failed (${response.status})`);
  }
}

export async function createGraphSubscription(accountId: string) {
  const token = await graphAccessToken(accountId);
  const expires = new Date(Date.now() + 2.5 * 24 * 60 * 60 * 1000);
  const response = await fetch(`${GRAPH}/subscriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      changeType: "created,updated",
      notificationUrl: `${appUrl()}/api/mail/webhooks/graph`,
      resource: "me/mailFolders('inbox')/messages",
      expirationDateTime: expires.toISOString(),
      clientState: process.env.MAIL_WEBHOOK_SECRET || "orbit-graph",
    }),
  });
  if (!response.ok) {
    return { id: null as string | null, expiresAt: null as Date | null };
  }
  const payload = (await response.json()) as { id?: string; expirationDateTime?: string };
  return {
    id: payload.id || null,
    expiresAt: payload.expirationDateTime ? new Date(payload.expirationDateTime) : expires,
  };
}

export async function renewGraphSubscription(accountId: string, subscriptionId: string) {
  const token = await graphAccessToken(accountId);
  const expires = new Date(Date.now() + 2.5 * 24 * 60 * 60 * 1000);
  const response = await fetch(`${GRAPH}/subscriptions/${subscriptionId}`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expirationDateTime: expires.toISOString() }),
  });
  if (!response.ok) {
    return createGraphSubscription(accountId);
  }
  return { id: subscriptionId, expiresAt: expires };
}
