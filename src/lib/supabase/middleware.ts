import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safePostAuthPath } from "@/lib/auth/guest-paths";

/**
 * Supabase middleware for session management
 * Refreshes the auth token on each request
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh the session - this is important for keeping the user logged in
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const publicPrefixes = [
    "/login",
    "/signup",
    "/forgot-password",
    "/auth/callback",
    "/auth/sso",
    "/sso/callback",
    "/auth/update-password",
    "/forms",
  ];
  const isExactPublic = pathname === "/";
  const isPublicRoute =
    isExactPublic || publicPrefixes.some((route) => pathname.startsWith(route));

  // Define static files that should never be redirected (PWA, icons, etc.)
  const staticFilePatterns = [
    /^\/sw\.js$/,
    /^\/workbox-.*\.js$/,
    /^\/swe-worker-.*\.js$/,
    /^\/manifest\.json$/,
    /^\/favicon\.(ico|png)$/,
    /^\/icons\//,
    /^\/brand\//,
    /^\/media\//,
  ];
  const isStaticFile = staticFilePatterns.some((pattern) =>
    pattern.test(request.nextUrl.pathname)
  );

  // Redirect unauthenticated users to login (skip API and static files)
  if (!user && !isPublicRoute && !isStaticFile && !request.nextUrl.pathname.startsWith("/api")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }

  // Authenticated users leave marketing and auth pages for the app
  if (user && (isExactPublic || pathname.startsWith("/login") || pathname.startsWith("/signup"))) {
    const url = request.nextUrl.clone();
    url.pathname = safePostAuthPath(
      request.nextUrl.searchParams.get("redirect") || request.nextUrl.searchParams.get("next")
    );
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

