import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import type { Database } from "@/types/database.types";

type CookieToSet = {
  name: string;
  value: string;
  options?: {
    domain?: string;
    maxAge?: number;
    path?: string;
    sameSite?: "lax" | "strict" | "none";
    expires?: Date;
    httpOnly?: boolean;
    secure?: boolean;
  };
};

/**
 * Route-handler Supabase client that can stamp auth cookies onto a redirect.
 * `cookies()` from next/headers does not always survive `NextResponse.redirect()`.
 */
export function createAuthRedirectClient(request: NextRequest) {
  const pending: CookieToSet[] = [];

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach((cookie) => {
            request.cookies.set(cookie.name, cookie.value);
            pending.push(cookie);
          });
        },
      },
    }
  );

  function redirectWithCookies(url: string) {
    const response = NextResponse.redirect(url);
    for (const { name, value, options } of pending) {
      response.cookies.set(name, value, options);
    }
    return response;
  }

  return { supabase, redirectWithCookies };
}
