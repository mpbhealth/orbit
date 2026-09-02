import { NextResponse } from "next/server";

/**
 * Public evaluate endpoint is retired.
 * Automations run from lib/events/dispatch.ts after tenant-checked writes,
 * and from the cron GET with CRON_SECRET.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Gone. Automations are dispatched internally." },
    { status: 410 }
  );
}
