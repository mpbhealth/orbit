import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { upsertMailAccount } from "@/lib/mail/accounts";
import { exchangeGraphCode, GRAPH_SCOPES, graphMe } from "@/lib/mail/graph";
import { ensureGraphSubscription, syncGraphInbox } from "@/lib/mail/sync";
import { workspacePath } from "@/lib/nav/routes";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const stateRaw = request.nextUrl.searchParams.get("state");
  if (!code || !stateRaw) {
    return NextResponse.json({ error: "Missing OAuth code" }, { status: 400 });
  }

  let state: { workspaceId: string; userId: string };
  try {
    state = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf8"));
  } catch {
    return NextResponse.json({ error: "Invalid state" }, { status: 400 });
  }

  const access = await requireWorkspaceMember(state.workspaceId);
  if (!access.ok) return NextResponse.redirect(new URL("/login", request.url));
  if (state.userId !== access.user.id) {
    return NextResponse.json({ error: "OAuth user mismatch" }, { status: 403 });
  }

  const tokens = await exchangeGraphCode(code, state.workspaceId);
  const me = await graphMe(tokens.access_token);
  const email = me.mail || me.userPrincipalName;
  if (!email) return NextResponse.json({ error: "Graph profile has no email" }, { status: 400 });

  const accountId = await upsertMailAccount({
    workspaceId: state.workspaceId,
    userId: access.user.id,
    provider: "graph",
    email,
    scopes: GRAPH_SCOPES,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
  });

  await syncGraphInbox(accountId, state.workspaceId).catch(() => undefined);
  await ensureGraphSubscription(accountId).catch(() => undefined);

  return NextResponse.redirect(
    new URL(`${workspacePath(state.workspaceId, "settings")}?tab=inbox&connected=outlook`, request.url)
  );
}
