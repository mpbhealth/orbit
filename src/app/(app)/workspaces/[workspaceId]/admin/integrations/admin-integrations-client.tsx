"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import {
  Zap,
  Settings,
  Check,
  X,
  RefreshCw,
  AlertCircle,
  Clock,
  Link,
  Key,
  Eye,
  EyeOff,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Webhook,
  ArrowDownToLine,
  ArrowUpFromLine,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { 
  OrbitIntegration,
  updateIntegration,
  setIntegrationSecret,
  refreshSignals,
} from "@/lib/actions/orbit-connect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatDistanceToNow } from "date-fns";

interface AdminIntegrationsClientProps {
  workspaceId: string;
  integrations: OrbitIntegration[];
}

export function AdminIntegrationsClient({ 
  workspaceId, 
  integrations: initialIntegrations 
}: AdminIntegrationsClientProps) {
  const [integrations, setIntegrations] = useState(initialIntegrations);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Config dialog
  const [configuring, setConfiguring] = useState<OrbitIntegration | null>(null);
  const [configBaseUrl, setConfigBaseUrl] = useState("");
  const [configEndpoint, setConfigEndpoint] = useState("");
  const [configRefreshInterval, setConfigRefreshInterval] = useState(60);
  const [configSecret, setConfigSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);

  const openConfig = (integration: OrbitIntegration) => {
    setConfigBaseUrl(integration.base_url || "");
    setConfigEndpoint(integration.signals_endpoint || "");
    setConfigRefreshInterval(integration.refresh_interval_seconds);
    setConfigSecret("");
    setShowSecret(false);
    setConfiguring(integration);
  };

  const handleToggleEnabled = (integration: OrbitIntegration) => {
    startTransition(async () => {
      const result = await updateIntegration(integration.id, {
        is_enabled: !integration.is_enabled,
      });

      if (result.success) {
        setIntegrations(prev => prev.map(i => 
          i.id === integration.id 
            ? { ...i, is_enabled: !i.is_enabled }
            : i
        ));
      }
    });
  };

  const handleSaveConfig = () => {
    if (!configuring) return;

    startTransition(async () => {
      // Update integration settings
      const result = await updateIntegration(configuring.id, {
        base_url: configBaseUrl || undefined,
        signals_endpoint: configEndpoint || undefined,
        refresh_interval_seconds: configRefreshInterval,
      });

      // Set secret if provided
      if (configSecret) {
        const secretName = configuring.type === "webhooks_push" 
          ? "HMAC_SHARED_SECRET" 
          : "API_TOKEN";
        
        await setIntegrationSecret(configuring.id, secretName, configSecret);
      }

      if (result.success) {
        setIntegrations(prev => prev.map(i => 
          i.id === configuring.id 
            ? { 
                ...i, 
                base_url: configBaseUrl || null, 
                signals_endpoint: configEndpoint || null,
                refresh_interval_seconds: configRefreshInterval,
              }
            : i
        ));
        setConfiguring(null);
      }
    });
  };

  const handleRefresh = (integration: OrbitIntegration) => {
    startTransition(async () => {
      const result = await refreshSignals(workspaceId, integration.key);

      // Update last sync status
      setIntegrations(prev => prev.map(i => 
        i.id === integration.id 
          ? { 
              ...i, 
              last_sync_at: new Date().toISOString(),
              last_sync_status: result.success ? "success" : "error",
              last_sync_error: result.error || null,
            }
          : i
      ));
    });
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "signals_pull":
        return <ArrowDownToLine className="w-4 h-4" />;
      case "webhooks_push":
        return <Webhook className="w-4 h-4" />;
      case "both":
        return <Zap className="w-4 h-4" />;
      default:
        return <Link className="w-4 h-4" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "signals_pull":
        return "Pull Signals";
      case "webhooks_push":
        return "Webhooks";
      case "both":
        return "Pull + Webhooks";
      default:
        return type;
    }
  };

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="w-full px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">Integrations</h1>
              <p className="text-sm text-muted-foreground">
                Connect MPB systems for live signals and badges
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="w-full px-6 py-6">
        {/* Info Banner */}
        <div className="mb-6 p-4 rounded-xl bg-cyan-500/5 border border-cyan-500/20">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-cyan-700 dark:text-cyan-400 font-medium">How Integrations Work</p>
              <p className="text-sm text-muted-foreground mt-1">
                <strong>Pull Signals:</strong> Orbit fetches counts from your systems periodically.<br />
                <strong>Webhooks:</strong> Your systems push events to Orbit in real-time.
              </p>
            </div>
          </div>
        </div>

        {/* Integrations List */}
        <div className="space-y-4">
          {integrations.map((integration, index) => (
            <motion.div
              key={integration.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className={cn(
                "rounded-xl border bg-muted/40",
                integration.is_enabled 
                  ? "border-emerald-500/30" 
                  : "border-border"
              )}
            >
              {/* Main Row */}
              <div className="p-4 flex items-center gap-4">
                <div className={cn(
                  "w-12 h-12 rounded-xl flex items-center justify-center shrink-0",
                  integration.is_enabled 
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-muted text-muted-foreground"
                )}>
                  {getTypeIcon(integration.type)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-medium text-foreground">{integration.name}</h3>
                    <span className={cn(
                      "px-2 py-0.5 rounded text-xs",
                      integration.is_enabled 
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground"
                    )}>
                      {integration.is_enabled ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground flex items-center gap-2 mt-0.5">
                    <span className="font-mono">{integration.key}</span>
                    <span>•</span>
                    <span>{getTypeLabel(integration.type)}</span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {/* Last Sync Status */}
                  {integration.last_sync_at && (
                    <div className="text-right hidden md:block">
                      <p className="text-xs text-muted-foreground">Last sync</p>
                      <p className={cn(
                        "text-xs",
                        integration.last_sync_status === "success" && "text-emerald-600 dark:text-emerald-400",
                        integration.last_sync_status === "error" && "text-rose-600 dark:text-rose-400",
                        integration.last_sync_status === "pending" && "text-amber-600 dark:text-amber-400"
                      )}>
                        {formatDistanceToNow(new Date(integration.last_sync_at), { addSuffix: true })}
                      </p>
                    </div>
                  )}

                  {/* Refresh Button */}
                  {integration.type !== "webhooks_push" && integration.is_enabled && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRefresh(integration)}
                      disabled={isPending}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <RefreshCw className={cn(
                        "w-4 h-4",
                        isPending && "animate-spin"
                      )} />
                    </Button>
                  )}

                  {/* Toggle */}
                  <Switch
                    checked={integration.is_enabled}
                    onCheckedChange={() => handleToggleEnabled(integration)}
                  />

                  {/* Config Button */}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => openConfig(integration)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Settings className="w-4 h-4" />
                  </Button>

                  {/* Expand */}
                  <button
                    onClick={() => setExpandedId(expandedId === integration.id ? null : integration.id)}
                    className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    {expandedId === integration.id ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Expanded Details */}
              {expandedId === integration.id && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="px-4 pb-4 border-t border-border pt-4"
                >
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Base URL</p>
                      <p className="text-sm text-foreground font-mono truncate">
                        {integration.base_url || "Not configured"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Signals Endpoint</p>
                      <p className="text-sm text-foreground font-mono truncate">
                        {integration.signals_endpoint || "/api/signals"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Refresh Interval</p>
                      <p className="text-sm text-foreground">
                        {integration.refresh_interval_seconds}s
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Webhook URL</p>
                      <p className="text-sm text-cyan-700 dark:text-cyan-400 font-mono truncate">
                        /api/orbit/webhooks/{integration.key}
                      </p>
                    </div>
                  </div>

                  {integration.last_sync_error && (
                    <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20">
                      <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">Last Error</p>
                      <p className="text-sm text-rose-700 dark:text-rose-400 mt-1">{integration.last_sync_error}</p>
                    </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Config Dialog */}
      <Dialog open={!!configuring} onOpenChange={() => setConfiguring(null)}>
        <DialogContent className="orbit-panel sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Configure {configuring?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {configuring?.type !== "webhooks_push" && (
              <>
                <div className="space-y-2">
                  <Label>Base URL</Label>
                  <Input
                    value={configBaseUrl}
                    onChange={(e) => setConfigBaseUrl(e.target.value)}
                    placeholder="https://api.example.com"
                    className="orbit-input"
                  />
                  <p className="text-xs text-muted-foreground">The base URL for your system&apos;s API</p>
                </div>

                <div className="space-y-2">
                  <Label>Signals Endpoint</Label>
                  <Input
                    value={configEndpoint}
                    onChange={(e) => setConfigEndpoint(e.target.value)}
                    placeholder="/api/signals"
                    className="orbit-input"
                  />
                  <p className="text-xs text-muted-foreground">Relative or absolute path to the signals endpoint</p>
                </div>

                <div className="space-y-2">
                  <Label>Refresh Interval (seconds)</Label>
                  <Input
                    type="number"
                    value={configRefreshInterval}
                    onChange={(e) => setConfigRefreshInterval(parseInt(e.target.value) || 60)}
                    min={10}
                    max={3600}
                    className="orbit-input"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Key className="w-4 h-4" />
                {configuring?.type === "webhooks_push" ? "HMAC Shared Secret" : "API Token"}
              </Label>
              <div className="relative">
                <Input
                  type={showSecret ? "text" : "password"}
                  value={configSecret}
                  onChange={(e) => setConfigSecret(e.target.value)}
                  placeholder="Enter new secret (leave empty to keep existing)"
                  className="orbit-input pr-10"
                />
                <button
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">
                {configuring?.type === "webhooks_push" 
                  ? "Used to validate incoming webhooks via HMAC-SHA256"
                  : "Used for authenticating with the external API"
                }
              </p>
            </div>

            {configuring?.type !== "signals_pull" && (
              <div className="p-3 rounded-lg bg-violet-500/10 border border-violet-500/20">
                <p className="text-xs text-violet-700 dark:text-violet-400 font-medium mb-1">Webhook Endpoint</p>
                <code className="text-sm text-violet-600 dark:text-violet-400 font-mono">
                  POST /api/orbit/webhooks/{configuring?.key}
                </code>
                <p className="text-xs text-muted-foreground mt-2">
                  Configure your system to send events to this URL with the HMAC signature in the <code className="text-violet-600 dark:text-violet-400">X-Orbit-Signature</code> header.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <button
              onClick={() => setConfiguring(null)}
              className="px-4 py-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveConfig}
              disabled={isPending}
              className={cn(
                "px-4 py-2 rounded-xl font-medium",
                "bg-violet-500 text-white",
                "hover:bg-violet-600 transition-colors",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              Save Configuration
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

