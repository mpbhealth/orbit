import { NextRequest, NextResponse } from "next/server";
import { createAuthRedirectClient } from "@/lib/supabase/route-handler";
import { resolvePostAuthPath } from "@/lib/auth/post-auth-path";

/**
 * Auth callback handler for OAuth and email confirmation flows
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const { supabase, redirectWithCookies } = createAuthRedirectClient(request);
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const dest = await resolvePostAuthPath(searchParams.get("next"));
      return redirectWithCookies(`${origin}${dest}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
}
