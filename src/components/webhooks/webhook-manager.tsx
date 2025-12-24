"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Edit2,
  ToggleLeft,
  ToggleRight,
  ExternalLink,
  Play,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import type { Webhook, WebhookLog } from "@/types/database.types";

const WEBHOOK_EVENTS = [
  { value: "item.created", label: "Item Created" },
  { value: "item.updated", label: "Item Updated" },
  { value: "item.deleted", label: "Item Deleted" },
  { value: "status.changed", label: "Status Changed" },
  { value: "assignee.changed", label: "Assignee Changed" },
  { value: "due_date.changed", label: "Due Date Changed" },
  { value: "comment.added", label: "Comment Added" },
];

interface WebhookManagerProps {
  workspaceId: string;
  webhooks: Webhook[];
  canManage: boolean;
}

export function WebhookManager({
  workspaceId,
  webhooks: initialWebhooks,
  canManage,
}: WebhookManagerProps) {
  const router = useRouter();
  const supabase = useSupabaseClient();
  const [webhooks, setWebhooks] = useState(initialWebhooks);
  const [selectedWebhook, setSelectedWebhook] = useState<Webhook | null>(null);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Form state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    url: "",
    secret: "",
    events: [] as string[],
  });

  const handleOpenCreateDialog = () => {
    setIsEditing(false);
    setFormData({ name: "", url: "", secret: "", events: [] });
    setIsDialogOpen(true);
  };

  const handleOpenEditDialog = (webhook: Webhook) => {
    setIsEditing(true);
    setFormData({
      name: webhook.name,
      url: webhook.url,
      secret: webhook.secret || "",
      events: webhook.events,
    });
    setSelectedWebhook(webhook);
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    setIsLoading(true);

    if (isEditing && selectedWebhook) {
      // Update existing webhook
      const { error } = await supabase
        .from("webhooks")
        .update({
          name: formData.name,
          url: formData.url,
          secret: formData.secret || null,
          events: formData.events,
        })
        .eq("id", selectedWebhook.id);

      if (!error) {
        setWebhooks((prev) =>
          prev.map((w) =>
            w.id === selectedWebhook.id
              ? { ...w, ...formData, secret: formData.secret || null }
              : w
          )
        );
      }
    } else {
      // Create new webhook
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) {
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("webhooks")
        .insert({
          workspace_id: workspaceId,
          name: formData.name,
          url: formData.url,
          secret: formData.secret || null,
          events: formData.events,
          created_by: user.user.id,
        })
        .select()
        .single();

      if (!error && data) {
        setWebhooks((prev) => [data, ...prev]);
      }
    }

    setIsLoading(false);
    setIsDialogOpen(false);
    setSelectedWebhook(null);
  };

  const handleToggleEnabled = async (webhook: Webhook) => {
    const { error } = await supabase
      .from("webhooks")
      .update({ is_enabled: !webhook.is_enabled })
      .eq("id", webhook.id);

    if (!error) {
      setWebhooks((prev) =>
        prev.map((w) =>
          w.id === webhook.id ? { ...w, is_enabled: !w.is_enabled } : w
        )
      );
    }
  };

  const handleDelete = async (webhook: Webhook) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete the webhook "${webhook.name}"?`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from("webhooks")
      .delete()
      .eq("id", webhook.id);

    if (!error) {
      setWebhooks((prev) => prev.filter((w) => w.id !== webhook.id));
      if (selectedWebhook?.id === webhook.id) {
        setSelectedWebhook(null);
        setLogs([]);
      }
    }
  };

  const handleTestWebhook = async (webhook: Webhook) => {
    setIsLoading(true);

    // Dispatch a test event via API
    const response = await fetch("/api/webhooks/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ webhookId: webhook.id }),
    });

    const result = await response.json();
    
    if (result.success) {
      alert(`Webhook test successful! Status: ${result.status}`);
    } else {
      alert(`Webhook test failed: ${result.error}`);
    }

    setIsLoading(false);
    
    // Refresh logs if viewing this webhook
    if (selectedWebhook?.id === webhook.id) {
      loadLogs(webhook.id);
    }
  };

  const loadLogs = async (webhookId: string) => {
    const { data } = await supabase
      .from("webhook_logs")
      .select("*")
      .eq("webhook_id", webhookId)
      .order("created_at", { ascending: false })
      .limit(50);

    setLogs(data || []);
  };

  const handleSelectWebhook = async (webhook: Webhook) => {
    setSelectedWebhook(webhook);
    await loadLogs(webhook.id);
  };

  const toggleEvent = (event: string) => {
    setFormData((prev) => ({
      ...prev,
      events: prev.events.includes(event)
        ? prev.events.filter((e) => e !== event)
        : [...prev.events, event],
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Webhooks</h2>
          <p className="text-sm text-muted-foreground">
            Send real-time notifications to external systems when events occur.
          </p>
        </div>
        {canManage && (
          <Button onClick={handleOpenCreateDialog}>
            <Plus className="h-4 w-4 mr-2" />
            Add Webhook
          </Button>
        )}
      </div>

      {/* Webhooks list */}
      <div className="grid gap-4 md:grid-cols-2">
        {webhooks.map((webhook) => (
          <Card
            key={webhook.id}
            className={cn(
              "cursor-pointer transition-colors hover:border-primary",
              selectedWebhook?.id === webhook.id && "border-primary"
            )}
            onClick={() => handleSelectWebhook(webhook)}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  {webhook.name}
                  <Badge
                    variant={webhook.is_enabled ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {webhook.is_enabled ? "Active" : "Disabled"}
                  </Badge>
                </CardTitle>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTestWebhook(webhook);
                      }}
                      disabled={isLoading}
                    >
                      <Play className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleEnabled(webhook);
                      }}
                    >
                      {webhook.is_enabled ? (
                        <ToggleRight className="h-4 w-4 text-primary" />
                      ) : (
                        <ToggleLeft className="h-4 w-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEditDialog(webhook);
                      }}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(webhook);
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground truncate mb-2">
                {webhook.url}
              </p>
              <div className="flex flex-wrap gap-1">
                {webhook.events.slice(0, 3).map((event) => (
                  <Badge key={event} variant="outline" className="text-xs">
                    {event}
                  </Badge>
                ))}
                {webhook.events.length > 3 && (
                  <Badge variant="outline" className="text-xs">
                    +{webhook.events.length - 3} more
                  </Badge>
                )}
              </div>
            </CardContent>
          </Card>
        ))}

        {webhooks.length === 0 && (
          <Card className="col-span-full">
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">
                No webhooks configured yet.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Logs section */}
      {selectedWebhook && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Recent Logs - {selectedWebhook.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[300px]">
              {logs.length > 0 ? (
                <div className="space-y-2">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center gap-3 p-2 rounded border"
                    >
                      {log.response_status && log.response_status < 300 ? (
                        <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {log.event}
                          </Badge>
                          {log.response_status && (
                            <span className="text-xs text-muted-foreground">
                              HTTP {log.response_status}
                            </span>
                          )}
                          {log.duration_ms && (
                            <span className="text-xs text-muted-foreground">
                              {log.duration_ms}ms
                            </span>
                          )}
                        </div>
                        {log.error && (
                          <p className="text-xs text-destructive mt-1">
                            {log.error}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formatRelativeTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">
                  No logs yet
                </p>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Edit Webhook" : "Create Webhook"}
            </DialogTitle>
            <DialogDescription>
              Configure the webhook endpoint and select events to subscribe to.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                placeholder="My Webhook"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label>URL</Label>
              <Input
                placeholder="https://example.com/webhook"
                value={formData.url}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, url: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label>Secret (optional)</Label>
              <Input
                placeholder="Signing secret for HMAC verification"
                value={formData.secret}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, secret: e.target.value }))
                }
              />
              <p className="text-xs text-muted-foreground">
                Used to verify webhook signatures via X-Webhook-Signature header
              </p>
            </div>

            <div className="space-y-2">
              <Label>Events</Label>
              <div className="grid grid-cols-2 gap-2">
                {WEBHOOK_EVENTS.map((event) => (
                  <div
                    key={event.value}
                    className="flex items-center gap-2 p-2 rounded border cursor-pointer hover:bg-muted/50"
                    onClick={() => toggleEvent(event.value)}
                  >
                    <Checkbox
                      checked={formData.events.includes(event.value)}
                      onCheckedChange={() => toggleEvent(event.value)}
                    />
                    <span className="text-sm">{event.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                isLoading ||
                !formData.name ||
                !formData.url ||
                formData.events.length === 0
              }
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isEditing ? (
                "Update"
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}




