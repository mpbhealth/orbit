/**
 * useIntegrationSignals - Hook for fetching and refreshing integration signal badges
 * Powers Planet Badges in Galaxy Quicklinks with live counts
 */

import { useState, useEffect, useCallback } from "react";
import { useSupabaseClient } from "@/providers/supabase-provider";

export interface IntegrationSignalBadge {
  id: string;
  connectionId: string;
  signalType: string;
  integrationKey: string;
  value: number;
  severity: "info" | "warning" | "critical";
  label: string;
  href?: string;
  lastUpdated: Date;
  isStale: boolean;
}

interface UseIntegrationSignalsOptions {
  workspaceId: string;
  autoRefresh?: boolean;
  refreshInterval?: number; // milliseconds
}

export function useIntegrationSignals({
  workspaceId,
  autoRefresh = true,
  refreshInterval = 60000, // 1 minute default
}: UseIntegrationSignalsOptions) {
  const supabase = useSupabaseClient();
  const [signals, setSignals] = useState<IntegrationSignalBadge[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchSignals = useCallback(async () => {
    if (!workspaceId) return;

    try {
      setError(null);
      
      // Fetch integration connections with their signals
      // Note: integration_connections table may not be in generated types
      const { data: connections, error: connError } = await (supabase as any)
        .from("integration_connections")
        .select(`
          id,
          name,
          provider,
          is_enabled,
          integration_signals (
            id,
            signal_type,
            data,
            fetched_at,
            expires_at
          )
        `)
        .eq("workspace_id", workspaceId)
        .eq("is_enabled", true);

      if (connError) {
        setError(connError.message);
        return;
      }

      const now = new Date();
      const badges: IntegrationSignalBadge[] = [];

      connections?.forEach((connection: any) => {
        connection.integration_signals?.forEach((signal: any) => {
          const data = signal.data as Record<string, any>;
          const expiresAt = new Date(signal.expires_at);
          const isStale = expiresAt < now;

          badges.push({
            id: signal.id,
            connectionId: connection.id,
            signalType: signal.signal_type,
            integrationKey: connection.provider,
            value: data.count || data.value || 0,
            severity: data.severity || determineSeverity(data.count || 0, signal.signal_type),
            label: data.label || formatSignalLabel(signal.signal_type),
            href: data.href || undefined,
            lastUpdated: new Date(signal.fetched_at),
            isStale,
          });
        });
      });

      setSignals(badges);
      setLastRefresh(now);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch signals");
    } finally {
      setIsLoading(false);
    }
  }, [workspaceId, supabase]);

  // Initial fetch
  useEffect(() => {
    fetchSignals();
  }, [fetchSignals]);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(fetchSignals, refreshInterval);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshInterval, fetchSignals]);

  // Get badge for a specific quicklink by badge_source
  const getBadgeForSource = useCallback(
    (badgeSource: string): IntegrationSignalBadge | null => {
      return signals.find(
        (s) =>
          s.signalType === badgeSource ||
          s.integrationKey === badgeSource ||
          `${s.integrationKey}_${s.signalType}` === badgeSource
      ) || null;
    },
    [signals]
  );

  // Get total counts by severity
  const getCounts = useCallback(() => {
    return {
      total: signals.reduce((sum, s) => sum + s.value, 0),
      critical: signals.filter((s) => s.severity === "critical").reduce((sum, s) => sum + s.value, 0),
      warning: signals.filter((s) => s.severity === "warning").reduce((sum, s) => sum + s.value, 0),
      info: signals.filter((s) => s.severity === "info").reduce((sum, s) => sum + s.value, 0),
    };
  }, [signals]);

  return {
    signals,
    isLoading,
    lastRefresh,
    error,
    refresh: fetchSignals,
    getBadgeForSource,
    getCounts,
  };
}

/**
 * Determine severity based on count thresholds
 */
function determineSeverity(
  count: number,
  signalType: string
): "info" | "warning" | "critical" {
  // SLA and overdue signals are more urgent
  if (signalType.includes("sla") || signalType.includes("overdue")) {
    if (count >= 5) return "critical";
    if (count >= 1) return "warning";
  }

  // Incident and alert signals
  if (signalType.includes("incident") || signalType.includes("alert")) {
    if (count >= 3) return "critical";
    if (count >= 1) return "warning";
  }

  // General thresholds
  if (count >= 20) return "warning";
  if (count >= 50) return "critical";

  return "info";
}

/**
 * Format signal type into human-readable label
 */
function formatSignalLabel(signalType: string): string {
  return signalType
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

