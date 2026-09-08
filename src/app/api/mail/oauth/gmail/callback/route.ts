import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { upsertMailAccount } from "@/lib/mail/accounts";
import { emailFromIdToken, exchangeGmailCode, GMAIL_SCOPES } from "@/lib/mail/gmail";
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

  const tokens = await exchangeGmailCode(code, state.workspaceId);
  const email = emailFromIdToken(tokens.id_token) || access.user.email;
  if (!email) return NextResponse.json({ error: "Gmail profile has no email" }, { status: 400 });

  await upsertMailAccount({
    workspaceId: state.workspaceId,
    userId: access.user.id,
    provider: "gmail",
    email,
    scopes: GMAIL_SCOPES,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
  });

  return NextResponse.redirect(
    new URL(`${workspacePath(state.workspaceId, "settings")}?tab=inbox&connected=gmail`, request.url)
  );
}
