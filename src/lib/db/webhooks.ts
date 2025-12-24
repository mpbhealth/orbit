import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { Webhook, WebhookLog, Json } from "@/types/database.types";

export const WEBHOOK_EVENTS = [
  { value: "item.created", label: "Item Created" },
  { value: "item.updated", label: "Item Updated" },
  { value: "item.deleted", label: "Item Deleted" },
  { value: "status.changed", label: "Status Changed" },
  { value: "assignee.changed", label: "Assignee Changed" },
  { value: "due_date.changed", label: "Due Date Changed" },
  { value: "comment.added", label: "Comment Added" },
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number]["value"];

/**
 * Get all webhooks for a workspace
 */
export async function getWorkspaceWebhooks(workspaceId: string): Promise<Webhook[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("webhooks")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching webhooks:", error);
    return [];
  }

  return data;
}

/**
 * Get a webhook by ID
 */
export async function getWebhook(webhookId: string): Promise<Webhook | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("webhooks")
    .select("*")
    .eq("id", webhookId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get webhook logs
 */
export async function getWebhookLogs(
  webhookId: string,
  limit: number = 50
): Promise<WebhookLog[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("webhook_logs")
    .select("*")
    .eq("webhook_id", webhookId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Error fetching webhook logs:", error);
    return [];
  }

  return data;
}

/**
 * Create a webhook
 */
export async function createWebhook(
  workspaceId: string,
  data: {
    name: string;
    url: string;
    events: string[];
    secret?: string;
    headers?: Record<string, string>;
  }
): Promise<{ success: boolean; data?: Webhook; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: webhook, error } = await supabase
    .from("webhooks")
    .insert({
      workspace_id: workspaceId,
      name: data.name,
      url: data.url,
      events: data.events,
      secret: data.secret || null,
      headers: (data.headers || {}) as unknown as Json,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: webhook };
}

/**
 * Update a webhook
 */
export async function updateWebhook(
  webhookId: string,
  data: {
    name?: string;
    url?: string;
    events?: string[];
    secret?: string | null;
    is_enabled?: boolean;
    headers?: Record<string, string>;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("webhooks")
    .update(data)
    .eq("id", webhookId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a webhook
 */
export async function deleteWebhook(webhookId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("webhooks")
    .delete()
    .eq("id", webhookId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Dispatch webhook event
 */
export async function dispatchWebhookEvent(
  workspaceId: string,
  event: WebhookEvent,
  payload: Record<string, unknown>
): Promise<void> {
  const adminClient = await createAdminClient();

  // Get enabled webhooks for this event
  const { data: webhooks } = await adminClient
    .from("webhooks")
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("is_enabled", true)
    .contains("events", [event]);

  if (!webhooks || webhooks.length === 0) {
    return;
  }

  // Dispatch to each webhook
  for (const webhook of webhooks) {
    const startTime = Date.now();
    let responseStatus: number | null = null;
    let responseBody: string | null = null;
    let error: string | null = null;

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Webhook-Event": event,
        ...(webhook.headers as Record<string, string> || {}),
      };

      // Add HMAC signature if secret is set
      if (webhook.secret) {
        const crypto = await import("crypto");
        const signature = crypto
          .createHmac("sha256", webhook.secret)
          .update(JSON.stringify(payload))
          .digest("hex");
        headers["X-Webhook-Signature"] = signature;
      }

      const response = await fetch(webhook.url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          event,
          timestamp: new Date().toISOString(),
          payload,
        }),
      });

      responseStatus = response.status;
      responseBody = await response.text().catch(() => null);
    } catch (err) {
      error = err instanceof Error ? err.message : "Unknown error";
    }

    const durationMs = Date.now() - startTime;

    // Log the webhook call
    await adminClient.from("webhook_logs").insert({
      webhook_id: webhook.id,
      event,
      payload: payload as unknown as Json,
      response_status: responseStatus,
      response_body: responseBody?.substring(0, 10000) || null,
      error,
      duration_ms: durationMs,
    });
  }
}

/**
 * Test a webhook with sample payload
 */
export async function testWebhook(
  webhookId: string
): Promise<{ success: boolean; status?: number; error?: string }> {
  const webhook = await getWebhook(webhookId);

  if (!webhook) {
    return { success: false, error: "Webhook not found" };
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
      const crypto = await import("crypto");
      const signature = crypto
        .createHmac("sha256", webhook.secret)
        .update(JSON.stringify(testPayload))
        .digest("hex");
      headers["X-Webhook-Signature"] = signature;
    }

    const response = await fetch(webhook.url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: "test",
        timestamp: new Date().toISOString(),
        payload: testPayload,
      }),
    });

    return { success: response.ok, status: response.status };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Request failed" };
  }
}




