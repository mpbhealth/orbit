import { createHmac, timingSafeEqual } from "node:crypto";
import type { OrbitAuthEmailKind } from "./orbit-auth-email";

export type AuthHookPayload = {
  user?: {
    email?: string;
    user_metadata?: { full_name?: string };
  };
  email_data?: {
    token?: string;
    token_hash?: string;
    redirect_to?: string;
    email_action_type?: string;
    token_new?: string;
    token_hash_new?: string;
  };
};

export function normalizeHookSecret(raw: string): string {
  return raw.replace(/^v1,/, "").replace(/^whsec_/, "");
}

export function verifySendEmailHook(
  payload: string,
  headers: Headers,
  secret: string
): boolean {
  const bearer = headers.get("authorization");
  if (bearer?.startsWith("Bearer ") && bearer.slice(7) === secret) {
    return true;
  }

  const id = headers.get("webhook-id");
  const timestamp = headers.get("webhook-timestamp");
  const signatures = headers.get("webhook-signature");
  if (!id || !timestamp || !signatures) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;

  const key = Buffer.from(normalizeHookSecret(secret), "base64");
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");

  return signatures.split(" ").some((part) => {
    const sig = part.includes(",") ? part.split(",").slice(1).join(",") : part;
    const left = Buffer.from(sig);
    const right = Buffer.from(expected);
    return left.length === right.length && timingSafeEqual(left, right);
  });
}

export function authHookKind(type: string | undefined): OrbitAuthEmailKind | null {
  switch (type) {
    case "signup":
    case "recovery":
    case "magiclink":
    case "invite":
    case "email_change":
    case "email_change_new":
    case "reauthentication":
      return type;
    default:
      return null;
  }
}
