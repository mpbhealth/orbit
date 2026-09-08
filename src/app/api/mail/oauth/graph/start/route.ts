import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { graphConfigured } from "@/lib/mail/accounts";
import { graphAuthorizeUrl } from "@/lib/mail/graph";

export async function GET(request: NextRequest) {
  const workspaceId = request.nextUrl.searchParams.get("workspaceId") || "";
  if (!graphConfigured()) {
    return NextResponse.json({ error: "Microsoft Graph OAuth is not configured" }, { status: 503 });
  }
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: 401 });
  }
  const state = Buffer.from(
    JSON.stringify({ workspaceId, userId: access.user.id, t: Date.now() })
  ).toString("base64url");
  return NextResponse.redirect(graphAuthorizeUrl(state));
}
