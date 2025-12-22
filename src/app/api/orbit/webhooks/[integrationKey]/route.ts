import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

// Create a service role client for webhook handling (no user context)
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

interface RouteParams {
  params: Promise<{ integrationKey: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const { integrationKey } = await params;

  try {
    // Get workspace from header or query param
    const workspaceId = request.headers.get("X-Workspace-Id") || 
      request.nextUrl.searchParams.get("workspace");

    if (!workspaceId) {
      return NextResponse.json(
        { error: "Missing workspace identifier" },
        { status: 400 }
      );
    }

    // Get integration config
    const { data: integration, error: intError } = await supabase
      .from("orbit_integrations")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("key", integrationKey)
      .eq("is_enabled", true)
      .single();

    if (intError || !integration) {
      return NextResponse.json(
        { error: "Integration not found or disabled" },
        { status: 404 }
      );
    }

    // Get HMAC secret for this integration
    const { data: secrets } = await supabase
      .from("orbit_integration_secrets")
      .select("secret_name, secret_value")
      .eq("integration_id", integration.id);

    const hmacSecret = secrets?.find(s => s.secret_name === "HMAC_SHARED_SECRET")?.secret_value;

    // Get raw body for signature validation
    const body = await request.text();
    const signature = request.headers.get("X-Orbit-Signature") || 
      request.headers.get("X-Signature") ||
      request.headers.get("X-Hub-Signature-256");

    // Validate signature if secret is configured
    if (hmacSecret && signature) {
      const expectedSignature = crypto
        .createHmac("sha256", hmacSecret)
        .update(body)
        .digest("hex");

      // Handle both "sha256=" prefix and raw signature
      const cleanSignature = signature.replace("sha256=", "");

      try {
        const isValid = crypto.timingSafeEqual(
          Buffer.from(cleanSignature),
          Buffer.from(expectedSignature)
        );

        if (!isValid) {
          return NextResponse.json(
            { error: "Invalid signature" },
            { status: 401 }
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid signature format" },
          { status: 401 }
        );
      }
    } else if (hmacSecret && !signature) {
      return NextResponse.json(
        { error: "Missing signature header" },
        { status: 401 }
      );
    }

    // Parse body
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(body);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    // Extract event type
    const eventType = (payload.event_type as string) || 
      (payload.type as string) || 
      (payload.action as string) || 
      "unknown";

    // Log the webhook event
    const { data: event, error: eventError } = await supabase
      .from("orbit_webhook_events")
      .insert({
        workspace_id: workspaceId,
        integration_key: integrationKey,
        event_type: eventType,
        event_payload: payload,
        source_id: (payload.id as string) || null,
        request_headers: Object.fromEntries(request.headers.entries()),
        request_ip: request.headers.get("x-forwarded-for") || 
          request.headers.get("x-real-ip") || 
          "unknown",
        status: "received",
      })
      .select()
      .single();

    if (eventError) {
      console.error("Failed to log webhook event:", eventError);
      return NextResponse.json(
        { error: "Failed to process webhook" },
        { status: 500 }
      );
    }

    // Process event and update signals
    try {
      await processWebhookEvent(workspaceId, integrationKey, eventType, payload);

      // Mark as processed
      await supabase
        .from("orbit_webhook_events")
        .update({
          status: "processed",
          processed_at: new Date().toISOString(),
        })
        .eq("id", event.id);

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";

      await supabase
        .from("orbit_webhook_events")
        .update({
          status: "failed",
          error_message: errorMessage,
        })
        .eq("id", event.id);

      console.error("Failed to process webhook:", errorMessage);
    }

    return NextResponse.json({
      success: true,
      event_id: event.id,
    });

  } catch (error) {
    console.error("Webhook handler error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

async function processWebhookEvent(
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  // Extract signals from payload if present
  const signals = (payload.signals as Array<{
    key: string;
    value: number;
    label?: string;
    href?: string;
    severity?: string;
  }>) || [];

  // Also check for counts object (common pattern)
  const counts = payload.counts as Record<string, number> | undefined;

  if (counts) {
    for (const [key, value] of Object.entries(counts)) {
      signals.push({
        key,
        value,
        label: key.replace(/_/g, " "),
        severity: value > 10 ? "warning" : "info",
      });
    }
  }

  // Upsert signals
  for (const signal of signals) {
    await supabase.rpc("upsert_signal_cache", {
      p_workspace_id: workspaceId,
      p_integration_key: integrationKey,
      p_signal_key: signal.key,
      p_value: signal.value,
      p_payload: { source_event: eventType },
      p_href: signal.href || null,
      p_label: signal.label || signal.key.replace(/_/g, " "),
      p_severity: signal.severity || "info",
      p_ttl_seconds: 300, // 5 minutes TTL for webhook-pushed data
    });
  }

  // Integration-specific processing
  switch (integrationKey) {
    case "support":
      await processTicketWebhook(workspaceId, integrationKey, eventType, payload);
      break;
    case "leads":
      await processLeadWebhook(workspaceId, integrationKey, eventType, payload);
      break;
    case "it":
      await processIncidentWebhook(workspaceId, integrationKey, eventType, payload);
      break;
  }
}

async function processTicketWebhook(
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  // Handle ticket-specific events
  if (eventType === "ticket.created" || eventType === "ticket.updated") {
    const status = payload.status as string;
    const priority = payload.priority as string;

    // If high priority, mark as warning/critical
    if (priority === "high" || priority === "urgent") {
      await supabase.rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: "tickets_urgent",
        p_value: 1, // Increment logic would need to be more sophisticated
        p_label: "Urgent Tickets",
        p_severity: "critical",
        p_ttl_seconds: 300,
      });
    }
  }
}

async function processLeadWebhook(
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  // Handle lead-specific events
  if (eventType === "lead.created") {
    // New lead notification
    await supabase.rpc("upsert_signal_cache", {
      p_workspace_id: workspaceId,
      p_integration_key: integrationKey,
      p_signal_key: "leads_new_today",
      p_value: 1, // Would need aggregation
      p_label: "New Leads Today",
      p_severity: "info",
      p_ttl_seconds: 300,
    });
  }
}

async function processIncidentWebhook(
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  // Handle incident-specific events
  if (eventType === "incident.opened") {
    const severity = (payload.severity as string) || "medium";

    await supabase.rpc("upsert_signal_cache", {
      p_workspace_id: workspaceId,
      p_integration_key: integrationKey,
      p_signal_key: "it_incidents_active",
      p_value: 1,
      p_label: "Active Incidents",
      p_severity: severity === "critical" ? "critical" : "warning",
      p_ttl_seconds: 60, // Short TTL for incidents
    });
  }

  if (eventType === "incident.resolved") {
    await supabase.rpc("upsert_signal_cache", {
      p_workspace_id: workspaceId,
      p_integration_key: integrationKey,
      p_signal_key: "it_incidents_active",
      p_value: 0,
      p_label: "Active Incidents",
      p_severity: "info",
      p_ttl_seconds: 60,
    });
  }
}

// Support GET for health checks
export async function GET() {
  return NextResponse.json({
    status: "ok",
    message: "Orbit webhook endpoint ready",
    usage: {
      method: "POST",
      headers: {
        "X-Workspace-Id": "Your workspace ID",
        "X-Orbit-Signature": "HMAC-SHA256 signature",
        "Content-Type": "application/json",
      },
      body: {
        event_type: "ticket.created | lead.assigned | incident.opened | ...",
        signals: [
          { key: "signal_key", value: 123, label: "Display Label" }
        ],
        counts: {
          "tickets_open": 12,
          "leads_new": 5
        }
      }
    }
  });
}

