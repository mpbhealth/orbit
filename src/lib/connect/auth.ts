import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const CONNECT_EVENTS = [
  "item.created",
  "item.updated",
  "item.deleted",
  "status.changed",
  "assignee.changed",
  "due_date.changed",
  "comment.added",
] as const;

export function connectUnauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export function connectBadRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export function connectNotFound(error: string) {
  return NextResponse.json({ error }, { status: 404 });
}

export function connectError(error: string, status = 500) {
  return NextResponse.json({ error }, { status });
}

/** Bearer token must match ORBIT_CONNECT_SECRET. Never log the secret. */
export function assertConnectSecret(request: NextRequest): boolean {
  const secret = process.env.ORBIT_CONNECT_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "");
  if (!token || token.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(secret));
}

export async function connectAdmin() {
  return createAdminClient();
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}
