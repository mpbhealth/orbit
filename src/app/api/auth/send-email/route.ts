import { NextResponse } from "next/server";
import {
  authHookKind,
  verifySendEmailHook,
  type AuthHookPayload,
} from "@/lib/mail/auth-hook";
import {
  orbitConfirmationUrl,
  sendOrbitAuthEmail,
} from "@/lib/mail/orbit-auth-email";

export async function POST(request: Request) {
  const secret = process.env.SEND_EMAIL_HOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: { message: "Hook secret missing" } }, { status: 500 });
  }

  const payload = await request.text();
  if (!verifySendEmailHook(payload, request.headers, secret)) {
    return NextResponse.json({ error: { message: "Invalid signature" } }, { status: 401 });
  }

  let body: AuthHookPayload;
  try {
    body = JSON.parse(payload) as AuthHookPayload;
  } catch {
    return NextResponse.json({ error: { message: "Invalid JSON" } }, { status: 400 });
  }

  const kind = authHookKind(body.email_data?.email_action_type);
  const to = body.user?.email;
  if (!kind || !to) {
    return NextResponse.json({ error: { message: "Unsupported email" } }, { status: 400 });
  }

  const actionUrl = body.email_data?.token_hash
    ? orbitConfirmationUrl({
        tokenHash: body.email_data.token_hash,
        type: body.email_data.email_action_type || kind,
        redirectTo: body.email_data.redirect_to,
      })
    : undefined;

  const sent = await sendOrbitAuthEmail({
    kind,
    to,
    actionUrl,
    token: body.email_data?.token,
    recipientName:
      typeof body.user?.user_metadata?.full_name === "string"
        ? body.user.user_metadata.full_name
        : undefined,
    idempotency: `hook:${kind}:${to}:${body.email_data?.token_hash || body.email_data?.token || ""}`,
  });

  if (!sent.sent) {
    return NextResponse.json(
      { error: { message: sent.reason } },
      { status: sent.skipped ? 503 : 500 }
    );
  }

  return NextResponse.json({});
}
