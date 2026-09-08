import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { gmailConfigured } from "@/lib/mail/accounts";
import { gmailAuthorizeUrl } from "@/lib/mail/gmail";

export async function GET(request: NextRequest) {
  const workspaceId = request.nextUrl.searchParams.get("workspaceId") || "";
  if (!gmailConfigured()) {
    return NextResponse.json({ error: "Gmail OAuth is not configured" }, { status: 503 });
  }
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: 401 });
  }
  const state = Buffer.from(
    JSON.stringify({ workspaceId, userId: access.user.id, t: Date.now() })
  ).toString("base64url");
  return NextResponse.redirect(gmailAuthorizeUrl(state));
}
