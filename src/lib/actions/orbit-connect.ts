"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";
import crypto from "crypto";

// ============================================================================
// TYPES
// ============================================================================

export interface OrbitTool {
  id: string;
  workspace_id: string;
  key: string;
  name: string;
  description: string | null;
  default_url: string;
  icon_url: string | null;
  emoji: string | null;
  color: string | null;
  category: string;
  target_roles: string[];
  signal_key: string | null;
  position: number;
  is_pinned_default: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrbitIntegration {
  id: string;
  workspace_id: string;
  key: string;
  name: string;
  description: string | null;
  type: "signals_pull" | "webhooks_push" | "both";
  base_url: string | null;
  signals_endpoint: string | null;
  is_enabled: boolean;
  last_sync_at: string | null;
  last_sync_status: "success" | "error" | "pending" | null;
  last_sync_error: string | null;
  refresh_interval_seconds: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrbitSignal {
  id: string;
  workspace_id: string;
  integration_key: string;
  signal_key: string;
  value: number | null;
  payload: Record<string, unknown>;
  href: string | null;
  label: string | null;
  severity: "info" | "warning" | "critical" | null;
  refreshed_at: string;
  ttl_seconds: number;
  expires_at: string;
}

export interface OrbitToolCategory {
  id: string;
  workspace_id: string;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TOOL ACTIONS
// ============================================================================

export async function getTools(workspaceId: string): Promise<OrbitTool[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  // Note: orbit_tools table may not be in generated types
  const { data, error } = await (supabase as any)
    .from("orbit_tools" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("category")
    .order("position");

  if (error) {
    console.error("Error fetching tools:", error);
    return [];
  }

  return data as OrbitTool[];
}

export async function getToolCategories(workspaceId: string): Promise<OrbitToolCategory[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  // Note: orbit_tool_categories table may not be in generated types
  const { data, error } = await (supabase as any)
    .from("orbit_tool_categories" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("position");

  if (error) {
    console.error("Error fetching tool categories:", error);
    return [];
  }

  return data as OrbitToolCategory[];
}

export async function createTool(
  workspaceId: string,
  tool: {
    key: string;
    name: string;
    default_url: string;
    category: string;
    emoji?: string;
    color?: string;
    description?: string;
    target_roles?: string[];
    signal_key?: string;
  }
): Promise<{ success: boolean; tool?: OrbitTool; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("orbit_tools" as any)
    .insert({
      workspace_id: workspaceId,
      ...tool,
      emoji: tool.emoji || "🔗",
      color: tool.color || "cyan",
      target_roles: tool.target_roles || [],
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    console.error("Error creating tool:", error);
    return { success: false, error: error.message };
  }

  revalidatePath(`/workspaces/${workspaceId}/admin/tools`);
  return { success: true, tool: data as OrbitTool };
}

export async function updateTool(
  toolId: string,
  updates: Partial<Pick<OrbitTool, "name" | "default_url" | "emoji" | "color" | "description" | "category" | "target_roles" | "signal_key" | "is_pinned_default">>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("orbit_tools" as any)
    .update(updates)
    .eq("id", toolId);

  if (error) {
    console.error("Error updating tool:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function deleteTool(toolId: string): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("orbit_tools" as any)
    .delete()
    .eq("id", toolId);

  if (error) {
    console.error("Error deleting tool:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

// ============================================================================
// INTEGRATION ACTIONS
// ============================================================================

export async function getIntegrations(workspaceId: string): Promise<OrbitIntegration[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("orbit_integrations" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("name");

  if (error) {
    console.error("Error fetching integrations:", error);
    return [];
  }

  return data as OrbitIntegration[];
}

export async function updateIntegration(
  integrationId: string,
  updates: Partial<Pick<OrbitIntegration, "name" | "base_url" | "signals_endpoint" | "is_enabled" | "refresh_interval_seconds">>
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("orbit_integrations" as any)
    .update(updates)
    .eq("id", integrationId);

  if (error) {
    console.error("Error updating integration:", error);
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function setIntegrationSecret(
  integrationId: string,
  secretName: string,
  secretValue: string
): Promise<{ success: boolean; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  const { error } = await supabase
    .from("orbit_integration_secrets" as any)
    .upsert({
      integration_id: integrationId,
      secret_name: secretName,
      secret_value: secretValue,
    }, {
      onConflict: "integration_id,secret_name"
    });

  if (error) {
    console.error("Error setting integration secret:", error);
    return { success: false, error: error.message };
  }

  return { success: true };
}

// ============================================================================
// SIGNAL CACHE ACTIONS
// ============================================================================

export async function getSignals(workspaceId: string): Promise<OrbitSignal[]> {
  const user = await getUser();
  if (!user) return [];

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("orbit_signal_cache" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .gt("expires_at", new Date().toISOString());

  if (error) {
    console.error("Error fetching signals:", error);
    return [];
  }

  return data as OrbitSignal[];
}

export async function getSignalByKey(
  workspaceId: string, 
  signalKey: string
): Promise<OrbitSignal | null> {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("orbit_signal_cache" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("signal_key", signalKey)
    .gt("expires_at", new Date().toISOString())
    .single();

  if (error) {
    return null;
  }

  return data as OrbitSignal;
}

export async function refreshSignals(
  workspaceId: string,
  integrationKey: string
): Promise<{ success: boolean; signals?: OrbitSignal[]; error?: string }> {
  const user = await getUser();
  if (!user) return { success: false, error: "Unauthorized" };

  const supabase = await createClient();

  // Get integration config
  const { data: integration, error: intError } = await supabase
    .from("orbit_integrations" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .eq("key", integrationKey)
    .eq("is_enabled", true)
    .single();

  if (intError || !integration) {
    return { success: false, error: "Integration not found or disabled" };
  }

  if (!integration.base_url) {
    return { success: false, error: "Integration base_url not configured" };
  }

  // Get secret if needed
  const { data: secrets } = await supabase
    .from("orbit_integration_secrets" as any)
    .select("secret_name, secret_value")
    .eq("integration_id", integration.id);

  const secretMap = new Map(secrets?.map(s => [s.secret_name, s.secret_value]) || []);

  try {
    // Build endpoint URL
    const endpoint = integration.signals_endpoint 
      ? new URL(integration.signals_endpoint, integration.base_url).toString()
      : new URL("/api/signals", integration.base_url).toString();

    // Make request (with auth if available)
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const bearerToken = secretMap.get("BEARER_TOKEN");
    if (bearerToken) {
      headers["Authorization"] = `Bearer ${bearerToken}`;
    }

    const apiToken = secretMap.get("API_TOKEN");
    if (apiToken) {
      headers["X-API-Token"] = apiToken;
    }

    const response = await fetch(endpoint, { headers });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // Process signals
    const signals = data.signals || [];
    const updatedSignals: OrbitSignal[] = [];

    for (const signal of signals) {
      const { data: upserted } = await (supabase as any).rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: signal.key,
        p_value: signal.value || 0,
        p_payload: signal.payload || {},
        p_href: signal.href,
        p_label: signal.label,
        p_severity: signal.severity || "info",
        p_ttl_seconds: integration.refresh_interval_seconds,
      });

      if (upserted) {
        updatedSignals.push(upserted);
      }
    }

    // Update integration sync status
    await supabase
      .from("orbit_integrations" as any)
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: "success",
        last_sync_error: null,
      })
      .eq("id", integration.id);

    revalidatePath("/");
    return { success: true, signals: updatedSignals };

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";

    // Update integration sync status
    await supabase
      .from("orbit_integrations" as any)
      .update({
        last_sync_at: new Date().toISOString(),
        last_sync_status: "error",
        last_sync_error: errorMessage,
      })
      .eq("id", integration.id);

    return { success: false, error: errorMessage };
  }
}

// ============================================================================
// WEBHOOK VALIDATION
// ============================================================================

export async function validateWebhookSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
}

export async function processWebhookEvent(
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>,
  requestHeaders?: Record<string, string>,
  requestIp?: string
): Promise<{ success: boolean; eventId?: string; error?: string }> {
  const supabase = await createClient();

  // Log the webhook event
  const { data: event, error } = await supabase
    .from("orbit_webhook_events" as any)
    .insert({
      workspace_id: workspaceId,
      integration_key: integrationKey,
      event_type: eventType,
      event_payload: payload,
      source_id: payload.id as string || null,
      request_headers: requestHeaders,
      request_ip: requestIp,
      status: "received",
    })
    .select()
    .single();

  if (error) {
    console.error("Error logging webhook event:", error);
    return { success: false, error: error.message };
  }

  // Process event and update signals
  try {
    await processEventSignals(workspaceId, integrationKey, eventType, payload);

    // Mark as processed
    await supabase
      .from("orbit_webhook_events" as any)
      .update({
        status: "processed",
        processed_at: new Date().toISOString(),
      })
      .eq("id", event.id);

    revalidatePath("/");
    return { success: true, eventId: event.id };

  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";

    await supabase
      .from("orbit_webhook_events" as any)
      .update({
        status: "failed",
        error_message: errorMessage,
      })
      .eq("id", event.id);

    return { success: false, error: errorMessage };
  }
}

async function processEventSignals(
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
): Promise<void> {
  const supabase = await createClient();

  // Event-specific signal updates
  // This is extensible - add more event handlers as needed

  switch (integrationKey) {
    case "support":
      await processTicketEvent(supabase, workspaceId, integrationKey, eventType, payload);
      break;
    case "leads":
      await processLeadEvent(supabase, workspaceId, integrationKey, eventType, payload);
      break;
    case "it":
      await processIncidentEvent(supabase, workspaceId, integrationKey, eventType, payload);
      break;
  }
}

async function processTicketEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  // Increment/decrement ticket counts based on event
  const counts = payload.counts as Record<string, number> | undefined;

  if (counts) {
    if (counts.tickets_open !== undefined) {
      await (supabase as any).rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: "tickets_open",
        p_value: counts.tickets_open,
        p_label: "Open Tickets",
        p_severity: counts.tickets_open > 20 ? "warning" : "info",
        p_ttl_seconds: 300,
      });
    }

    if (counts.tickets_sla_risk !== undefined) {
      await (supabase as any).rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: "tickets_sla_risk",
        p_value: counts.tickets_sla_risk,
        p_label: "SLA at Risk",
        p_severity: counts.tickets_sla_risk > 0 ? "critical" : "info",
        p_ttl_seconds: 300,
      });
    }
  }
}

async function processLeadEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  const counts = payload.counts as Record<string, number> | undefined;

  if (counts) {
    if (counts.leads_new !== undefined) {
      await (supabase as any).rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: "leads_new",
        p_value: counts.leads_new,
        p_label: "New Leads",
        p_severity: "info",
        p_ttl_seconds: 300,
      });
    }
  }
}

async function processIncidentEvent(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  integrationKey: string,
  eventType: string,
  payload: Record<string, unknown>
) {
  const counts = payload.counts as Record<string, number> | undefined;

  if (counts) {
    if (counts.incidents_active !== undefined) {
      await (supabase as any).rpc("upsert_signal_cache", {
        p_workspace_id: workspaceId,
        p_integration_key: integrationKey,
        p_signal_key: "it_incidents",
        p_value: counts.incidents_active,
        p_label: "Active Incidents",
        p_severity: counts.incidents_active > 0 ? "critical" : "info",
        p_ttl_seconds: 60,
      });
    }
  }
}

// ============================================================================
// TOOL SEEDING FOR ROLES
// ============================================================================

export async function seedRoleToolpack(
  workspaceId: string,
  role: string,
  userId: string
): Promise<{ success: boolean; galaxyId?: string; error?: string }> {
  const supabase = await createClient();

  // Get tools for this role
  const { data: tools, error: toolsError } = await supabase
    .from("orbit_tools" as any)
    .select("*")
    .eq("workspace_id", workspaceId)
    .or(`target_roles.cs.{${role}},target_roles.eq.{}`);

  if (toolsError) {
    console.error("Error fetching tools for role:", toolsError);
    return { success: false, error: toolsError.message };
  }

  // Create galaxy for this role
  const roleDisplayName = role.charAt(0).toUpperCase() + role.slice(1);
  
  const { data: galaxy, error: galaxyError } = await supabase
    .from("quicklink_galaxies")
    .insert({
      workspace_id: workspaceId,
      user_id: userId,
      name: `${roleDisplayName} Tools`,
      icon: getRoleEmoji(role),
      color: getRoleColor(role),
      is_shared: false,
      created_by: userId,
    })
    .select()
    .single();

  if (galaxyError) {
    console.error("Error creating role galaxy:", galaxyError);
    return { success: false, error: galaxyError.message };
  }

  // Create quicklinks for each tool
  const quicklinks = tools?.map((tool, index) => ({
    galaxy_id: galaxy.id,
    label: tool.name,
    url: tool.default_url,
    emoji: tool.emoji || "🔗",
    color: tool.color || "cyan",
    signal_key: tool.signal_key,
    is_pinned: tool.is_pinned_default || false,
    position: index,
    open_in: "new_tab",
    created_by: userId,
  })) || [];

  if (quicklinks.length > 0) {
    const { error: linksError } = await supabase
      .from("quicklinks")
      .insert(quicklinks);

    if (linksError) {
      console.error("Error creating role quicklinks:", linksError);
    }
  }

  return { success: true, galaxyId: galaxy.id };
}

function getRoleEmoji(role: string): string {
  const emojiMap: Record<string, string> = {
    sales: "💼",
    concierge: "🎧",
    support: "🎫",
    accounting: "💰",
    it: "🖥️",
    leadership: "👑",
  };
  return emojiMap[role] || "🔗";
}

function getRoleColor(role: string): string {
  const colorMap: Record<string, string> = {
    sales: "emerald",
    concierge: "cyan",
    support: "violet",
    accounting: "amber",
    it: "violet",
    leadership: "rose",
  };
  return colorMap[role] || "cyan";
}

