import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/server";

/**
 * Manually trigger a signal pull from an integration
 * Admin-only endpoint for refreshing cached signals
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { workspaceId, integrationKey } = await request.json();

    if (!workspaceId || !integrationKey) {
      return NextResponse.json(
        { error: "Missing workspaceId or integrationKey" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Check user is admin of workspace
    const { data: membership } = await supabase
      .from("workspace_memberships")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .single();

    if (!membership || !["owner", "admin"].includes(membership.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Get integration config
    // Note: orbit_integrations table may not be in generated types yet
    const { data: integration, error: intError } = await (supabase as any)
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

    if (!integration.base_url) {
      return NextResponse.json(
        { error: "Integration base_url not configured" },
        { status: 400 }
      );
    }

    // Get secrets for this integration
    const { data: secrets } = await (supabase as any)
      .from("orbit_integration_secrets")
      .select("secret_name, secret_value")
      .eq("integration_id", integration.id);

    const secretMap = new Map(secrets?.map((s: any) => [s.secret_name, s.secret_value]) || []);

    // Build endpoint URL
    const endpoint = integration.signals_endpoint
      ? new URL(integration.signals_endpoint, integration.base_url).toString()
      : new URL("/api/signals", integration.base_url).toString();

    // Build request headers
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-Requested-By": "Orbit",
    };

    const bearerToken = secretMap.get("BEARER_TOKEN") as string | undefined;
    if (bearerToken) {
      headers["Authorization"] = `Bearer ${bearerToken}`;
    }

    const apiToken = secretMap.get("API_TOKEN") as string | undefined;
    if (apiToken) {
      headers["X-API-Token"] = apiToken;
    }

    // Fetch signals from external system
    let signalData;
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      signalData = await response.json();
    } catch (fetchError) {
      const errorMessage = fetchError instanceof Error ? fetchError.message : "Unknown fetch error";
      
      // Update integration sync status
      await (supabase as any)
        .from("orbit_integrations")
        .update({
          last_sync_at: new Date().toISOString(),
          last_sync_status: "error",
          last_sync_error: errorMessage,
        })
        .eq("id", integration.id);

      return NextResponse.json(
        { error: `Failed to fetch signals: ${errorMessage}` },
        { status: 502 }
      );
    }

    // Process and cache signals
    const signals = signalData.signals || [];
    const updatedSignals = [];

    for (const signal of signals) {
      // Note: upsert_signal_cache function may not be in generated types
      const { data: cached, error: cacheError } = await (supabase as any).rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: signal.key,
        p_value: signal.value || 0,
        p_payload: signal.payload || {},
        p_href: signal.href || null,
        p_label: signal.label || signal.key.replace(/_/g, " "),
        p_severity: signal.severity || "info",
        p_ttl_seconds: integration.refresh_interval_seconds,
      });

      if (!cacheError) {
        updatedSignals.push({
          key: signal.key,
          value: signal.value,
          cached: true,
        });
      }
    }

    // Update integration sync status
    await (supabase as any)
      .from("orbit_integrations")
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: "success",
        last_sync_error: null,
      })
      .eq("id", integration.id);

    return NextResponse.json({
      success: true,
      integration: integrationKey,
      signals: updatedSignals,
      refreshed_at: new Date().toISOString(),
    });

  } catch (error) {
    console.error("Signals pull error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

/**
 * Get cached signals for a workspace
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const workspaceId = request.nextUrl.searchParams.get("workspaceId");
    
    if (!workspaceId) {
      return NextResponse.json(
        { error: "Missing workspaceId" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Verify membership
    const { data: membership } = await supabase
      .from("workspace_memberships")
      .select("role")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .single();

    if (!membership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Get cached signals (not expired)
    const { data: signals, error } = await (supabase as any)
      .from("orbit_signal_cache")
      .select("*")
      .eq("workspace_id", workspaceId)
      .gt("expires_at", new Date().toISOString());

    if (error) {
      console.error("Error fetching signals:", error);
      return NextResponse.json(
        { error: "Failed to fetch signals" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      signals,
      count: signals.length,
      fetched_at: new Date().toISOString(),
    });

  } catch (error) {
    console.error("Signals get error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

