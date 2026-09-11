import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { createAuthRedirectClient } from "@/lib/supabase/route-handler";
import { activatePendingInvitesForEmail } from "@/lib/accounts/activate";
import { redeemAccountsSsoTicket } from "@/lib/accounts/orgs";
import { findAuthUserByEmail } from "@/lib/auth/find-user";
import { safeInternalPath } from "@/lib/auth/safe-path";
import { workspacePath } from "@/lib/nav";

function isSsoTicket(ticket: string): boolean {
  return ticket.length >= 8 && ticket.length <= 2048 && !/\s/.test(ticket);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const ticket = searchParams.get("ticket");
  const next = safeInternalPath(searchParams.get("next"));

  if (!ticket || !isSsoTicket(ticket)) {
    return NextResponse.redirect(`${origin}/login?error=missing_sso_ticket`);
  }

  const redeemed = await redeemAccountsSsoTicket(ticket);
  if ("error" in redeemed) {
    return NextResponse.redirect(`${origin}/login?error=sso_failed`);
  }

  const found = await findAuthUserByEmail(redeemed.email);
  const admin = await createAdminClient();
  let userId = found.user?.id;

  if (!userId) {
    const created = await admin.auth.admin.createUser({
      email: redeemed.email,
      email_confirm: true,
      user_metadata: {
        full_name: redeemed.full_name,
        accounts_sub: redeemed.sub,
      },
    });
    if (created.error || !created.data.user) {
      return NextResponse.redirect(`${origin}/login?error=sso_user_create_failed`);
    }
    userId = created.data.user.id;
  }

  const link = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: redeemed.email,
  });
  const tokenHash = link.data.properties?.hashed_token;
  if (link.error || !tokenHash) {
    return NextResponse.redirect(`${origin}/login?error=sso_session_failed`);
  }

  const { supabase, redirectWithCookies } = createAuthRedirectClient(request);
  const { error: verifyError } = await supabase.auth.verifyOtp({
    type: "email",
    token_hash: tokenHash,
  });
  if (verifyError) {
    return NextResponse.redirect(`${origin}/login?error=sso_verify_failed`);
  }

  const activated = await activatePendingInvitesForEmail({
    email: redeemed.email,
    userId,
    accountsOrgId: redeemed.org_id,
  });

  let dest = activated.workspaceIds[0]
    ? workspacePath(activated.workspaceIds[0], "station")
    : next !== "/home"
      ? next
      : "/home";

  if (dest === "/home") {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: membership } = await supabase
        .from("workspace_memberships")
        .select("workspace_id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (membership?.workspace_id) {
        dest = workspacePath(membership.workspace_id, "station");
      }
    }
  }

  return redirectWithCookies(`${origin}${dest}`);
}
