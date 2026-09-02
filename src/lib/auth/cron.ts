import { NextResponse } from "next/server";

/**
 * Fail-closed cron authentication.
 * Vercel Cron sends Authorization: Bearer ${CRON_SECRET} on GET and POST.
 * Missing secret or missing/mismatched header is always 401.
 */
export function assertCron(request: Request): NextResponse | null {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}
