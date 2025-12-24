import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import crypto from "crypto";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const { webhookId } = await request.json();

  // Get the webhook
  const { data: webhook, error: webhookError } = await supabase
    .from("webhooks")
    .select("*")
    .eq("id", webhookId)
    .single();

  if (webhookError || !webhook) {
    return NextResponse.json({ success: false, error: "Webhook not found" }, { status: 404 });
  }

  const testPayload = {
    test: true,
    message: "This is a test webhook from Orbit",
    timestamp: new Date().toISOString(),
  };

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Webhook-Event": "test",
      ...(webhook.headers as Record<string, string> || {}),
    };

    if (webhook.secret) {
      const signature = crypto
        .createHmac("sha256", webhook.secret)
        .update(JSON.stringify(testPayload))
        .digest("hex");
      headers["X-Webhook-Signature"] = signature;
    }

    const startTime = Date.now();
    
    const response = await fetch(webhook.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: "test",
        timestamp: new Date().toISOString(),
        payload: testPayload,
      }),
    });

    const durationMs = Date.now() - startTime;
    const responseBody = await response.text().catch(() => null);

    // Log the test
    await supabase.from("webhook_logs").insert({
      webhook_id: webhookId,
      event: "test",
      payload: testPayload,
      response_status: response.status,
      response_body: responseBody?.substring(0, 10000) || null,
      duration_ms: durationMs,
    });

    return NextResponse.json({ success: response.ok, status: response.status });
  } catch (err) {
    const error = err instanceof Error ? err.message : "Request failed";
    
    // Log the error
    await supabase.from("webhook_logs").insert({
      webhook_id: webhookId,
      event: "test",
      payload: testPayload,
      error,
    });

    return NextResponse.json({ success: false, error });
  }
}




