import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { syncGraphInbox } from "@/lib/mail/sync";

export async function POST(request: NextRequest) {
  const validation = request.nextUrl.searchParams.get("validationToken");
  if (validation) {
    return new NextResponse(validation, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  const payload = (await request.json().catch(() => null)) as {
    value?: { clientState?: string; resourceData?: { id?: string }; subscriptionId?: string }[];
  } | null;

  const expected = process.env.MAIL_WEBHOOK_SECRET || "orbit-graph";
  const notes = payload?.value || [];
  if (!notes.length) return NextResponse.json({ ok: true });

  const admin = await createAdminClient();
  for (const note of notes) {
    if (note.clientState && note.clientState !== expected) continue;
    const key = `graph:${note.subscriptionId || "sub"}:${note.resourceData?.id || Date.now()}`;
    const { error } = await admin.from("mail_idempotency").insert({ id: key });
    if (error) continue;

    const { data: account } = await admin
      .from("mail_accounts")
      .select("id, workspace_id")
      .eq("subscription_id", note.subscriptionId || "")
      .maybeSingle();
    if (account) {
      await syncGraphInbox(account.id, account.workspace_id).catch(() => undefined);
    }
  }

  return NextResponse.json({ ok: true });
}
