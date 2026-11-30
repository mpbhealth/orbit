import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { createAuthRedirectClient } from "@/lib/supabase/route-handler";
import { activatePendingInvites, supabaseInviteStore } from "@/lib/accounts/activate";
import { adminListUsersPage, findSsoUsers, loadCandidates } from "@/lib/accounts/orbit-directory";
import { redeemAccountsTicket } from "@/lib/accounts/redeem";
import {
  isForeignSsoNavigation,
  SSO_RATE_LIMIT,
  ssoRateLimitKey,
} from "@/lib/accounts/request-guard";
import { ssoSignIn, type SsoAuditEvent } from "@/lib/accounts/sso-sign-in";
import { getAuditContext } from "@/lib/utils/audit-log";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { safeInternalPath } from "@/lib/auth/safe-path";
import { workspacePath } from "@/lib/nav";

/**
 * ARYX Accounts single sign-on. `/sso/callback` moves the ticket from the URL
 * fragment to `?ticket=` and lands here. All decisions live in
 * `@/lib/accounts/sso-sign-in`; this file wires Orbit's clients into it.
 *
 * Orbit holds no ARYX Accounts privileged key: the ticket is redeemed through
 * Accounts' public `redeem-sso-ticket` edge function with the publishable key.
 * Orbit's own service role is used only against Orbit's own database.
 *
 * Before anything is redeemed or written: a request a browser marks as coming
 * from another site is refused (request-guard.ts), and each client IP is rate
 * limited. Neither touches the browser's existing session.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IP = /^[0-9a-f:.]{2,45}$/i;

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const ticket = searchParams.get("ticket");
  const next = safeInternalPath(searchParams.get("next"));

  if (!ticket) {
    return NextResponse.redirect(`${origin}/login?error=missing_sso_ticket`);
  }

  if (isForeignSsoNavigation(request.headers)) {
    console.error("accounts sso: refused a cross-site request");
    return NextResponse.redirect(`${origin}/login?error=sso_failed`);
  }

  const limited = checkRateLimit(ssoRateLimitKey(request.headers), SSO_RATE_LIMIT);
  if (!limited.success) {
    console.error("accounts sso: rate limited");
    return NextResponse.redirect(`${origin}/login?error=sso_rate_limited`);
  }

  const admin = await createAdminClient();
  const { supabase, redirectWithCookies } = createAuthRedirectClient(request);
  const context = getAuditContext(request);

  const audit = async (event: SsoAuditEvent) => {
    try {
      const { error } = await admin.from("audit_logs").insert({
        action: event.action,
        user_id: event.userId,
        entity_type: "accounts_identity",
        entity_id: UUID.test(event.sub) ? event.sub : null,
        metadata: event.metadata as never,
        ip_address: context.ip_address && IP.test(context.ip_address) ? context.ip_address : null,
        user_agent: context.user_agent?.slice(0, 512) ?? null,
      });
      if (error) console.error(`accounts sso: audit insert failed (${event.action})`);
    } catch {
      console.error(`accounts sso: audit insert threw (${event.action})`);
    }
  };

  // The access token of the session minted below, kept only for revoking the
  // linked account's other sessions in this request.
  let mintedAccessToken: string | null = null;

  const outcome = await ssoSignIn(ticket, {
    redeem: (t) => redeemAccountsTicket(t),
    findCandidates: async ({ sub, email }) => {
      const found = await findSsoUsers(adminListUsersPage(admin), { sub, email });
      if ("error" in found) return found;
      const [bound, byEmail] = await Promise.all([
        loadCandidates(admin, found.bound),
        loadCandidates(admin, found.byEmail),
      ]);
      if ("error" in bound) return bound;
      if ("error" in byEmail) return byEmail;
      return { bound, byEmail };
    },
    createUser: async ({ email, fullName, appMetadata }) => {
      const created = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: fullName },
        app_metadata: appMetadata,
      });
      if (created.error || !created.data.user) return { error: "auth admin createUser failed" };
      return { userId: created.data.user.id };
    },
    updateAppMetadata: async (userId, patch) => {
      const { error } = await admin.auth.admin.updateUserById(userId, { app_metadata: patch });
      return error ? { error: "auth admin updateUserById failed" } : {};
    },
    mintSession: async (email) => {
      const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
      const tokenHash = link.data.properties?.hashed_token;
      if (link.error || !tokenHash) return { error: "generateLink failed" };
      const { data, error } = await supabase.auth.verifyOtp({ type: "email", token_hash: tokenHash });
      if (error || !data.user) return { error: "verifyOtp failed" };
      mintedAccessToken = data.session?.access_token ?? null;
      return { userId: data.user.id };
    },
    secureAccount: async (userId) => {
      // Nobody knows the new password; the person signs in through Accounts
      // (or resets it by email). Then every other session is revoked.
      const rotated = await admin.auth.admin.updateUserById(userId, {
        password: randomBytes(48).toString("base64url"),
      });
      if (rotated.error) return { error: "password reset failed" };
      if (!mintedAccessToken) return { error: "no minted session" };
      const revoked = await admin.auth.admin.signOut(mintedAccessToken, "others");
      if (revoked.error) return { error: "session revocation failed" };
      return {};
    },
    signOut: async () => {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // No session to drop.
      }
    },
    activateInvites: (input) => activatePendingInvites(supabaseInviteStore(admin), input),
    audit,
  });

  if (!outcome.ok) {
    return redirectWithCookies(`${origin}/login?error=${outcome.errorParam}`);
  }

  let dest = outcome.workspaceIds[0]
    ? workspacePath(outcome.workspaceIds[0], "station")
    : next;

  if (dest === "/home") {
    const { data: membership } = await supabase
      .from("workspace_memberships")
      .select("workspace_id")
      .eq("user_id", outcome.userId)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    if (membership?.workspace_id) {
      dest = workspacePath(membership.workspace_id, "station");
    }
  }

  return redirectWithCookies(`${origin}${dest}`);
}
