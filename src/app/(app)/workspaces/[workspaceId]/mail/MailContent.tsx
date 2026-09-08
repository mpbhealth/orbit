"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, RefreshCw, Send, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ItemPicker } from "@/components/mail/item-picker";
import { RichEditor } from "@/components/composer/rich-editor";
import { htmlToPlainText } from "@/lib/composer/sanitize";
import {
  disconnectMailbox,
  linkMailToItem,
  sendConnectedMail,
  syncMailbox,
} from "@/lib/actions/mail";
import { useToast } from "@/lib/hooks/use-toast";

type Account = {
  id: string;
  provider: "graph" | "gmail";
  email: string;
  status: string;
  last_sync_at: string | null;
  last_error: string | null;
};

type Message = {
  id: string;
  subject: string | null;
  snippet: string | null;
  from_email: string | null;
  folder: string;
  is_draft: boolean;
  received_at: string | null;
};

export function MailContent({
  workspaceId,
  accounts,
  messages,
  graphReady,
  gmailReady,
}: {
  workspaceId: string;
  accounts: Account[];
  messages: Message[];
  graphReady: boolean;
  gmailReady: boolean;
}) {
  const { toast } = useToast();
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState("");
  const [text, setText] = useState("");
  const [item, setItem] = useState<{ id: string; label: string } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(messages[0]?.id ?? null);
  const inboxHref = `/workspaces/${workspaceId}/settings?tab=inbox`;

  const send = async () => {
    const result = await sendConnectedMail({
      workspaceId,
      to,
      subject,
      text: text || htmlToPlainText(html),
    });
    toast({
      title: result.success ? "Sent" : "Send failed",
      description: result.success ? subject : result.error,
      variant: result.success ? "default" : "destructive",
    });
  };

  return (
    <div className="flex h-full flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Mail</h1>
          <p className="text-sm text-muted-foreground">
            Your connected Outlook inbox. Gmail can send until Google verification is done.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={inboxHref}>
              <Settings className="mr-2 h-4 w-4" />
              Inbox settings
            </Link>
          </Button>
          <Button asChild variant={graphReady ? "default" : "secondary"} disabled={!graphReady}>
            <a href={`/api/mail/oauth/graph/start?workspaceId=${workspaceId}`}>Connect Outlook</a>
          </Button>
          <Button asChild variant="outline" disabled={!gmailReady}>
            <a href={`/api/mail/oauth/gmail/start?workspaceId=${workspaceId}`}>
              Connect Gmail (send)
            </a>
          </Button>
        </div>
      </div>

      {!graphReady && !gmailReady ? (
        <p className="rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          Outlook and Gmail are not turned on yet.{" "}
          <Link href={inboxHref} className="underline">
            Open Inbox settings
          </Link>{" "}
          to add the apps, then connect your mailbox.
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-3">
          <div className="rounded-lg border p-3">
            <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Accounts</p>
            {accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No mailbox connected. Use Connect Outlook above, or finish setup in settings.
              </p>
            ) : (
              accounts.map((account) => (
                <div key={account.id} className="mb-2 text-sm">
                  <div className="font-medium">{account.email}</div>
                  <div className="text-xs text-muted-foreground">
                    {account.provider === "graph" ? "Outlook" : "Gmail"} · {account.status}
                  </div>
                  <div className="mt-1 flex gap-1">
                    {account.provider === "graph" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2"
                        onClick={async () => {
                          const result = await syncMailbox(workspaceId, account.id);
                          toast({
                            title: result.success ? "Synced" : "Sync failed",
                            description: result.success
                              ? `${result.data?.count ?? 0} messages`
                              : result.error,
                          });
                        }}
                      >
                        <RefreshCw className="mr-1 h-3 w-3" />
                        Sync inbox
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2"
                      onClick={async () => {
                        const result = await disconnectMailbox(workspaceId, account.id);
                        toast({
                          title: result.success ? "Disconnected" : "Could not disconnect",
                          description: result.error,
                          variant: result.success ? "default" : "destructive",
                        });
                      }}
                    >
                      Disconnect
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="rounded-lg border">
            <p className="border-b px-3 py-2 text-xs font-medium uppercase text-muted-foreground">
              Inbox
            </p>
            <div className="max-h-[420px] overflow-auto">
              {messages.length === 0 ? (
                <p className="p-3 text-sm text-muted-foreground">No synced mail yet.</p>
              ) : (
                messages.map((message) => (
                  <button
                    key={message.id}
                    type="button"
                    onClick={() => setSelectedId(message.id)}
                    className={`block w-full border-b px-3 py-2 text-left text-sm ${
                      selectedId === message.id ? "bg-muted" : ""
                    }`}
                  >
                    <div className="truncate font-medium">{message.subject || "(no subject)"}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {message.from_email} · {message.folder}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-lg border p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-medium">
              <Send className="h-4 w-4" />
              Compose
            </div>
            <div className="space-y-2">
              <Input placeholder="To" value={to} onChange={(e) => setTo(e.target.value)} />
              <Input placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
              <RichEditor
                placeholder="Write as you — this uses the connected mailbox, not Orbit notices."
                onChange={(nextHtml, nextText) => {
                  setHtml(nextHtml);
                  setText(nextText);
                }}
              />
              <Button onClick={() => void send()} disabled={!to || !subject || !text}>
                Send from mailbox
              </Button>
            </div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="mb-2 flex items-center gap-2 text-sm font-medium">
              <Mail className="h-4 w-4" />
              Link selected message to an item
            </div>
            <div className="flex gap-2">
              <ItemPicker workspaceId={workspaceId} value={item} onChange={setItem} />
              <Button
                variant="outline"
                disabled={!selectedId || !item}
                onClick={async () => {
                  if (!selectedId || !item) return;
                  const result = await linkMailToItem({
                    workspaceId,
                    mailMessageId: selectedId,
                    itemId: item.id,
                  });
                  toast({
                    title: result.success ? "Linked" : "Link failed",
                    description: result.success ? item.label : result.error,
                  });
                }}
              >
                Link
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
