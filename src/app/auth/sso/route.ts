import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { activatePendingInvitesForEmail } from "@/lib/accounts/activate";
import { redeemAccountsSsoTicket } from "@/lib/accounts/orgs";
import { findAuthUserByEmail } from "@/lib/auth/find-user";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const ticket = searchParams.get("ticket");
  const next = searchParams.get("next") || "/home";

  if (!ticket) {
    return NextResponse.redirect(`${origin}/login?error=missing_sso_ticket`);
  }

  const redeemed = await redeemAccountsSsoTicket(ticket);
  if ("error" in redeemed) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(redeemed.error)}`
    );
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

  const supabase = await createClient();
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

  const dest =
    activated.workspaceIds[0]
      ? `/workspaces/${activated.workspaceIds[0]}`
      : next.startsWith("/")
        ? next
        : "/home";

  return NextResponse.redirect(`${origin}${dest}`);
}
