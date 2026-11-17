"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Inbox, Mail, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/lib/hooks/use-toast";
import { disconnectMailbox, syncMailbox } from "@/lib/actions/mail";
import {
  saveNotificationPrefs,
  saveWorkspaceAppSecrets,
  type InboxSetup,
  type NotificationPrefs,
} from "@/lib/actions/inbox";
import type { AppSecretKind, SecretSource } from "@/lib/workspace/app-secret-kinds";

type Account = {
  id: string;
  provider: "graph" | "gmail";
  email: string;
  status: string;
};

const SOURCE_LABEL: Record<SecretSource, string> = {
  workspace: "This workspace",
  hosting: "Orbit hosting",
  none: "Not set",
};

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <Badge variant={ok ? "default" : "outline"} className="font-normal">
      {ok ? "Ready" : "Needs setup"} · {label}
    </Badge>
  );
}

export function InboxSettings({
  workspaceId,
  canManage,
  setup,
  accounts,
  connected,
  setupHint,
}: {
  workspaceId: string;
  canManage: boolean;
  setup: InboxSetup;
  accounts: Account[];
  connected?: string;
  setupHint?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<NotificationPrefs>(setup.prefs);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingKeys, setSavingKeys] = useState(false);
  const [keys, setKeys] = useState<Partial<Record<AppSecretKind, string>>>({});
  const connectedLabel = connected === "outlook" ? "Outlook" : connected === "gmail" ? "Gmail" : null;
  const needsApp = setupHint === "outlook" || setupHint === "gmail";

  const setPref = async (next: NotificationPrefs) => {
    setPrefs(next);
    setSavingPrefs(true);
    const result = await saveNotificationPrefs(workspaceId, next);
    setSavingPrefs(false);
    if (!result.success) {
      setPrefs(setup.prefs);
      toast({ title: "Could not save", description: result.error, variant: "destructive" });
    }
  };

  const saveKeys = async () => {
    setSavingKeys(true);
    const result = await saveWorkspaceAppSecrets(workspaceId, keys);
    setSavingKeys(false);
    if (!result.success) {
      toast({ title: "Could not save keys", description: result.error, variant: "destructive" });
      return;
    }
    setKeys({});
    toast({ title: "Saved", description: "Workspace keys stay on the server." });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {connectedLabel ? (
        <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          {connectedLabel} is connected. You can send from Mail now.
        </p>
      ) : null}
      {needsApp ? (
        <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          {canManage
            ? "Add the Outlook or Gmail app keys below, save, then connect your mailbox."
            : "Ask a workspace admin to add Outlook or Gmail under Inbox."}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <StatusPill ok={setup.assistantReady} label="ARYX Navigator chat" />
        <StatusPill ok={setup.transactionalReady} label="Orbit email" />
        <StatusPill ok={setup.graphReady} label="Outlook" />
        <StatusPill ok={setup.gmailReady} label="Gmail send" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Your mailbox
          </CardTitle>
          <CardDescription>
            Connect Outlook for inbox + send. Gmail is send-only until Google finishes verification.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button asChild disabled={!setup.graphReady}>
              <a href={`/api/mail/oauth/graph/start?workspaceId=${workspaceId}`}>Connect Outlook</a>
            </Button>
            <Button asChild variant="outline" disabled={!setup.gmailReady}>
              <a href={`/api/mail/oauth/gmail/start?workspaceId=${workspaceId}`}>
                Connect Gmail (send)
              </a>
            </Button>
            <Button asChild variant="ghost">
              <a href={`/workspaces/${workspaceId}/mail`}>Open Mail</a>
            </Button>
          </div>
          {!setup.graphReady && !setup.gmailReady ? (
            <p className="text-sm text-muted-foreground">
              {canManage
                ? "Add Outlook or Gmail app keys in Workspace apps below, then come back and connect."
                : "Ask an admin to turn on Outlook or Gmail for this workspace."}
            </p>
          ) : null}
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No mailbox connected yet.</p>
          ) : (
            <div className="space-y-3">
              {accounts.map((account) => (
                <div
                  key={account.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium">{account.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {account.provider === "graph" ? "Outlook" : "Gmail"} · {account.status}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {account.provider === "graph" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          const result = await syncMailbox(workspaceId, account.id);
                          toast({
                            title: result.success ? "Inbox synced" : "Sync failed",
                            description: result.success
                              ? `${result.data?.count ?? 0} messages`
                              : result.error,
                          });
                          router.refresh();
                        }}
                      >
                        Sync
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        const result = await disconnectMailbox(workspaceId, account.id);
                        toast({
                          title: result.success ? "Disconnected" : "Could not disconnect",
                          description: result.success ? account.email : result.error,
                          variant: result.success ? "default" : "destructive",
                        });
                        router.refresh();
                      }}
                    >
                      Disconnect
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Inbox className="h-5 w-5" />
            Email me about
          </CardTitle>
          <CardDescription>These are Orbit notices, not your personal mailbox.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(
            [
              ["email_digest", "Daily briefing"],
              ["email_assignment", "When I’m assigned an item"],
              ["email_mention", "When someone @mentions me"],
              ["email_due_soon", "When my items are due soon"],
              ["email_invite", "When I’m added to a workspace"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-4">
              <Label htmlFor={key}>{label}</Label>
              <Switch
                id={key}
                checked={prefs[key]}
                disabled={savingPrefs}
                onCheckedChange={(checked) => void setPref({ ...prefs, [key]: checked })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Orbit
          </CardTitle>
          <CardDescription>
            Orbit answers overdue work and this page from the boards. Open with Option-Command-K, or the sentinel button. Sending mail still asks you to confirm.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {setup.assistantReady
              ? "Open-ended chat is ready in this workspace."
              : canManage
                ? "Overdue and My Work answers already work. Add an OpenAI or Gemini key under Workspace apps for open-ended chat."
                : "Orbit still answers overdue work. Ask an admin for a key if you want open-ended chat."}
          </p>
        </CardContent>
      </Card>

      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Workspace apps
            </CardTitle>
            <CardDescription>
              Paste keys here. They stay encrypted on the server. Leave a field blank to keep what’s
              already saved. Hosting keys are used when a workspace key is empty.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <KeyGroup
              title="Orbit chat"
              fields={[
                ["openai_api_key", "OpenAI key"],
                ["gemini_api_key", "Gemini key (fallback)"],
              ]}
              sources={setup.sources}
              values={keys}
              onChange={setKeys}
            />
            <KeyGroup
              title="Orbit email (Resend)"
              fields={[
                ["resend_api_key", "Resend key"],
                ["digest_from_email", "From address"],
              ]}
              sources={setup.sources}
              values={keys}
              onChange={setKeys}
            />
            <KeyGroup
              title="Outlook app"
              fields={[
                ["graph_client_id", "Application (client) ID"],
                ["graph_client_secret", "Client secret"],
              ]}
              sources={setup.sources}
              values={keys}
              onChange={setKeys}
            />
            <KeyGroup
              title="Gmail app"
              fields={[
                ["gmail_client_id", "Client ID"],
                ["gmail_client_secret", "Client secret"],
              ]}
              sources={setup.sources}
              values={keys}
              onChange={setKeys}
            />
            <Button onClick={() => void saveKeys()} disabled={savingKeys}>
              {savingKeys ? "Saving…" : "Save workspace keys"}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function KeyGroup({
  title,
  fields,
  sources,
  values,
  onChange,
}: {
  title: string;
  fields: [AppSecretKind, string][];
  sources: Record<AppSecretKind, SecretSource>;
  values: Partial<Record<AppSecretKind, string>>;
  onChange: (next: Partial<Record<AppSecretKind, string>>) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{title}</p>
      {fields.map(([kind, label]) => (
        <div key={kind} className="grid gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={kind}>{label}</Label>
            <span className="text-xs text-muted-foreground">{SOURCE_LABEL[sources[kind]]}</span>
          </div>
          <Input
            id={kind}
            type={kind === "digest_from_email" ? "text" : "password"}
            autoComplete="off"
            placeholder={
              kind === "digest_from_email"
                ? "ARYX Orbit <orbit@aryx.pro>"
                : sources[kind] === "none"
                  ? "Paste here"
                  : "Saved — type to replace"
            }
            value={values[kind] || ""}
            onChange={(event) => onChange({ ...values, [kind]: event.target.value })}
          />
        </div>
      ))}
    </div>
  );
}
