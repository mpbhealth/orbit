"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DefaultChatTransport } from "ai";
import { useChat } from "@ai-sdk/react";
import { Loader2, Mic, MicOff, Send, Sparkles, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confirmAssistantAction } from "@/lib/actions/assistant";
import { cn } from "@/lib/utils/cn";
import { useAssistant } from "./assistant-provider";

type BrowserSpeechRecognition = {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

const PRESETS = [
  "What can I do on this page?",
  "Find my boards and open one",
  "Create a follow-up item",
  "Draft a message to the team",
];

type AssistantChatProps = {
  variant: "bubble" | "dock";
  onClose: () => void;
};

export function AssistantChat({ variant, onClose }: AssistantChatProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { workspaceId } = useAssistant();
  const chat = useChat({
    transport: new DefaultChatTransport({
      api: "/api/assistant/chat",
      body: () => ({
        workspaceId,
        pathname,
      }),
    }),
  });
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const lastSpoken = useRef<string>("");

  const busy = chat.status === "submitted" || chat.status === "streaming";

  const lastAssistantText = useMemo(() => {
    const last = [...chat.messages].reverse().find((m) => m.role === "assistant");
    return (
      last?.parts
        ?.filter((part) => part.type === "text")
        .map((part) => ("text" in part ? part.text : ""))
        .join("\n") || ""
    );
  }, [chat.messages]);

  useEffect(() => {
    if (!speakReplies || !lastAssistantText || lastSpoken.current === lastAssistantText) return;
    lastSpoken.current = lastAssistantText;
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(lastAssistantText);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [lastAssistantText, speakReplies]);

  const send = async (text: string) => {
    const next = text.trim();
    if (!next || busy) return;
    setInput("");
    await chat.sendMessage({ text: next });
  };

  const toggleMic = () => {
    const Ctor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    if (!Ctor) {
      setInput((current) => current || "Voice isn’t available here — type instead.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript?: string }>> }) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript) void send(transcript);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden border bg-card shadow-xl",
        variant === "dock"
          ? "h-[560px] w-[440px] rounded-2xl"
          : "h-[520px] w-[380px] rounded-2xl"
      )}
    >
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Sparkles className="h-4 w-4 text-violet-500" />
          Assistant
          {workspaceId ? (
            <Link
              href={`/workspaces/${workspaceId}/settings?tab=inbox`}
              className="text-xs font-normal text-muted-foreground underline-offset-2 hover:underline"
            >
              Inbox settings
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon"
            variant={speakReplies ? "secondary" : "ghost"}
            className="h-8 w-8"
            onClick={() => setSpeakReplies((v) => !v)}
            aria-label="Speak replies"
          >
            <Volume2 className="h-4 w-4" />
          </Button>
          <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-auto px-3 py-3">
        {chat.messages.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Find work, explain this page, create items, or draft a message. Sending mail or
              channel messages needs a confirm.
              {workspaceId ? (
                <>
                  {" "}
                  Keys live in{" "}
                  <Link href={`/workspaces/${workspaceId}/settings?tab=inbox`} className="underline">
                    Settings → Inbox
                  </Link>
                  .
                </>
              ) : null}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="rounded-full border px-2.5 py-1 text-xs hover:bg-muted"
                  onClick={() => void send(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {chat.messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              "rounded-xl px-3 py-2 text-sm",
              message.role === "user" ? "ml-6 bg-primary/10" : "mr-6 bg-muted/60"
            )}
          >
            {message.parts.map((part, index) => {
              if (part.type === "text") {
                return (
                  <p key={index} className="whitespace-pre-wrap">
                    {part.text}
                  </p>
                );
              }
              if (!part.type.startsWith("tool-")) return null;
              const output =
                "output" in part && part.output && typeof part.output === "object"
                  ? (part.output as Record<string, unknown>)
                  : null;
              if (!output) {
                return (
                  <p key={index} className="text-xs text-muted-foreground">
                    Using {part.type.replace("tool-", "")}…
                  </p>
                );
              }
              if (output.needsConfirmation) {
                return (
                  <ConfirmCard
                    key={index}
                    workspaceId={workspaceId}
                    output={output}
                    busy={pending === String(output.tool)}
                    onConfirm={async () => {
                      if (!workspaceId) return;
                      setPending(String(output.tool));
                      const result = await confirmAssistantAction({
                        workspaceId,
                        tool: String(output.tool),
                        args: (output.args || {}) as Record<string, unknown>,
                      });
                      setPending(null);
                      await chat.sendMessage({
                        text: result.success
                          ? `Confirmed ${output.tool}. Tell me the result in one sentence.`
                          : `Confirmation failed: ${result.error}`,
                      });
                    }}
                  />
                );
              }
              const hits = Array.isArray(output.hits) ? output.hits : [];
              if (hits.length) {
                return (
                  <div key={index} className="mt-2 flex flex-wrap gap-1.5">
                    {hits.map((hit: { id: string; label: string; href: string }) => (
                      <button
                        key={hit.id}
                        type="button"
                        className="rounded-full border bg-background px-2 py-0.5 text-xs"
                        onClick={() => router.push(hit.href)}
                      >
                        {hit.label}
                      </button>
                    ))}
                  </div>
                );
              }
              if (typeof output.href === "string") {
                return (
                  <button
                    key={index}
                    type="button"
                    className="mt-2 rounded-full border bg-background px-2 py-0.5 text-xs"
                    onClick={() => router.push(String(output.href))}
                  >
                    {String(output.label || "Open")}
                  </button>
                );
              }
              return null;
            })}
          </div>
        ))}
        {busy ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Thinking
          </div>
        ) : null}
      </div>

      <form
        className="flex items-end gap-1 border-t p-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
      >
        <Button
          type="button"
          size="icon"
          variant={listening ? "default" : "ghost"}
          className="h-9 w-9"
          onClick={toggleMic}
          aria-label="Voice command"
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </Button>
        <textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={workspaceId ? "Ask or command…" : "Select a workspace first"}
          disabled={!workspaceId}
          rows={2}
          className="flex-1 resize-none rounded-md border bg-background px-2 py-1.5 text-sm outline-none"
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send(input);
            }
          }}
        />
        <Button type="submit" size="icon" className="h-9 w-9" disabled={!input.trim() || busy}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}

function ConfirmCard({
  output,
  busy,
  onConfirm,
  workspaceId,
}: {
  output: Record<string, unknown>;
  busy: boolean;
  onConfirm: () => void;
  workspaceId?: string;
}) {
  return (
    <div className="mt-2 rounded-lg border bg-background p-2">
      <p className="font-medium">{String(output.title || "Confirm action")}</p>
      <p className="mt-1 text-xs text-muted-foreground">{String(output.summary || "")}</p>
      <Button
        type="button"
        size="sm"
        className="mt-2"
        disabled={!workspaceId || busy}
        onClick={onConfirm}
      >
        {busy ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : null}
        Confirm
      </Button>
    </div>
  );
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}
