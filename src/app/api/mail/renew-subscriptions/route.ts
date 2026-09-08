import { NextRequest, NextResponse } from "next/server";
import { assertCron } from "@/lib/auth/cron";
import { renewExpiringSubscriptions } from "@/lib/mail/sync";

export async function GET(request: NextRequest) {
  const unauthorized = assertCron(request);
  if (unauthorized) return unauthorized;
  const result = await renewExpiringSubscriptions();
  return NextResponse.json({ ok: true, ...result });
}

export async function POST(request: NextRequest) {
  return GET(request);
}
