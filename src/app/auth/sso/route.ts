import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { createAuthRedirectClient } from "@/lib/supabase/route-handler";
import { activatePendingInvitesForEmail } from "@/lib/accounts/activate";
import { redeemAccountsSsoTicket } from "@/lib/accounts/orgs";
import { joinAccountsOrgWorkspace } from "@/lib/accounts/org-workspace";
import { orgWorkspaceStore } from "@/lib/accounts/org-workspace-store";
import { findAuthUserByEmail } from "@/lib/auth/find-user";
import { safeInternalPath } from "@/lib/auth/safe-path";
import { workspacePath } from "@/lib/nav";
import { getAuditContext } from "@/lib/utils/audit-log";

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

  // Orbit access in Accounts places the person in their organization's workspace,
  // so an expired invitation no longer leaves them on the empty first-run page.
  const joinedWorkspaceId = await joinAccountsOrgWorkspace(orgWorkspaceStore(admin), {
    userId,
    accountsOrgId: redeemed.org_id,
  });
  if (joinedWorkspaceId) {
    // Written with the service role: this request's own session is only on the
    // redirect response. A failed audit write must not fail the sign-in.
    const { error: auditError } = await admin.from("audit_logs").insert({
      action: "workspace.member.add",
      user_id: userId,
      workspace_id: joinedWorkspaceId,
      entity_type: "workspace_membership",
      entity_id: userId,
      metadata: { via: "accounts_sso", role: "member", accounts_org_id: redeemed.org_id },
      ...getAuditContext(request),
    });
    if (auditError) console.error("org workspace join audit", auditError.message);
  }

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
