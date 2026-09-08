import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { graphAuthorizeUrl } from "@/lib/mail/graph";
import { getOAuthApp } from "@/lib/workspace/app-secrets";

export async function GET(request: NextRequest) {
  const workspaceId = request.nextUrl.searchParams.get("workspaceId") || "";
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: 401 });
  }
  const app = await getOAuthApp(workspaceId, "graph");
  if (!app) {
    return NextResponse.redirect(
      new URL(`/workspaces/${workspaceId}/settings?tab=inbox&setup=outlook`, request.url)
    );
  }
  const state = Buffer.from(
    JSON.stringify({ workspaceId, userId: access.user.id, t: Date.now() })
  ).toString("base64url");
  return NextResponse.redirect(graphAuthorizeUrl(state, app.clientId));
}
