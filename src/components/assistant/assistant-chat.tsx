"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DefaultChatTransport } from "ai";
import { useChat } from "@ai-sdk/react";
import { Loader2, Mic, MicOff, Send, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { confirmAssistantAction } from "@/lib/actions/assistant";
import { ORBIT_CHARACTER } from "@/lib/assistant/character";
import { localTodayKey } from "@/lib/assistant/intent";
import type { MyWorkSnapshot, WorkItemFact } from "@/lib/assistant/my-work";
import { cn } from "@/lib/utils/cn";
import { useAssistant } from "./assistant-provider";
import { OrbitMark } from "./orbit-mark";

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
  "Are there any overdue tasks?",
  "What's due today?",
  "What can I do on this page?",
  "Find my boards and open one",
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
        today: localTodayKey(),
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
      data-testid="orbit-assistant"
      className={cn(
        "flex flex-col overflow-hidden p-[3px] shadow-[0_18px_50px_rgba(11,11,13,0.35)]",
        variant === "dock"
          ? "h-[560px] w-[440px] rounded-[1.55rem]"
          : "h-[520px] w-[380px] rounded-[1.55rem]"
      )}
      style={{
        background:
          "linear-gradient(160deg, #FF5A1F 0%, #0B0B0D 42%, #1A1A1A 70%, #FFC300 100%)",
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.35rem] bg-[#0F1014] text-[#F5F5F5]">
        <div className="relative flex items-center justify-between px-3 py-2.5">
          <div className="flex items-center gap-2.5">
            <OrbitMark size={36} />
            <div className="leading-tight">
              <p className="text-[13px] font-semibold tracking-wide text-[#F5F5F5]">
                {ORBIT_CHARACTER.name}
              </p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#A1A1AA]">
                {ORBIT_CHARACTER.title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {workspaceId ? (
              <Link
                href={`/workspaces/${workspaceId}/settings?tab=inbox`}
                className="mr-1 text-[10px] uppercase tracking-wide text-[#A1A1AA] underline-offset-2 hover:text-[#FFC300] hover:underline"
              >
                Keys
              </Link>
            ) : null}
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className={cn(
                "h-8 w-8 text-[#F5F5F5] hover:bg-white/10 hover:text-[#FFC300]",
                speakReplies && "bg-white/10 text-[#FFC300]"
              )}
              onClick={() => setSpeakReplies((v) => !v)}
              aria-label="Speak replies"
            >
              <Volume2 className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-[#F5F5F5] hover:bg-white/10 hover:text-[#FFC300]"
              onClick={onClose}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div
            className="pointer-events-none absolute inset-x-3 bottom-0 h-px"
            style={{
              background: "linear-gradient(90deg, #FF5A1F 0%, #FF7A00 50%, #FFC300 100%)",
            }}
          />
        </div>

        <div className="flex-1 space-y-3 overflow-auto px-3 py-3">
          {chat.messages.length === 0 ? (
            <div className="space-y-3">
              <div className="flex gap-3 rounded-2xl bg-white/[0.04] px-3 py-3 ring-1 ring-white/10">
                <OrbitMark size={44} />
                <div>
                  <p className="text-sm font-medium text-[#F5F5F5]">{ORBIT_CHARACTER.tagline}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                    {ORBIT_CHARACTER.idle}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-xs text-[#F5F5F5] hover:border-[#FF7A00]/50 hover:bg-[#FF7A00]/10"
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
                "rounded-2xl px-3 py-2 text-sm",
                message.role === "user"
                  ? "ml-8 bg-[#FF7A00]/15 text-[#FFF4ED] ring-1 ring-[#FF7A00]/25"
                  : "mr-6 bg-white/[0.05] text-[#F5F5F5] ring-1 ring-white/10"
              )}
            >
              {message.role === "assistant" ? (
                <p className="mb-1.5 text-[10px] uppercase tracking-[0.16em] text-[#FFC300]">
                  {ORBIT_CHARACTER.name}
                </p>
              ) : null}
              {message.parts.map((part, index) => {
                if (part.type === "text") {
                  return (
                    <p key={index} className="whitespace-pre-wrap">
                      {part.text}
                    </p>
                  );
                }
                if (part.type === "data-orbit-work" && "data" in part) {
                  return (
                    <WorkFacts
                      key={index}
                      snapshot={part.data as MyWorkSnapshot}
                      onOpen={(href) => router.push(href)}
                    />
                  );
                }
                if (!part.type.startsWith("tool-")) return null;
                const output =
                  "output" in part && part.output && typeof part.output === "object"
                    ? (part.output as Record<string, unknown>)
                    : null;
                if (!output) {
                  return (
                    <p key={index} className="text-xs text-[#A1A1AA]">
                      {ORBIT_CHARACTER.scanning}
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
                if (output.counts && output.items) {
                  return (
                    <WorkFacts
                      key={index}
                      snapshot={output as unknown as MyWorkSnapshot}
                      onOpen={(href) => router.push(href)}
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
                          className="rounded-full border border-white/10 bg-[#0B0B0D] px-2 py-0.5 text-xs text-[#F5F5F5]"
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
                      className="mt-2 rounded-full border border-white/10 bg-[#0B0B0D] px-2 py-0.5 text-xs"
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
            <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF7A00]" />
              {ORBIT_CHARACTER.scanning}
            </div>
          ) : null}
        </div>

        <form
          className="flex items-end gap-1 border-t border-white/10 p-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <Button
            type="button"
            size="icon"
            variant={listening ? "default" : "ghost"}
            className="h-9 w-9 text-[#F5F5F5] hover:bg-white/10"
            onClick={toggleMic}
            aria-label="Voice command"
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </Button>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={workspaceId ? "Ask ARYX Navigator…" : "Select a workspace first"}
            disabled={!workspaceId}
            rows={2}
            className="flex-1 resize-none rounded-xl border border-white/10 bg-[#0B0B0D] px-2 py-1.5 text-sm text-[#F5F5F5] outline-none placeholder:text-[#A1A1AA]"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(input);
              }
            }}
          />
          <Button
            type="submit"
            size="icon"
            className="h-9 w-9 bg-[#FF7A00] text-white hover:bg-[#FF5A1F]"
            disabled={!input.trim() || busy}
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}

function WorkFacts({
  snapshot,
  onOpen,
}: {
  snapshot: MyWorkSnapshot;
  onOpen: (href: string) => void;
}) {
  const overdue = [
    ...snapshot.items.mineOverdue,
    ...snapshot.items.workspaceOverdue.filter(
      (item) => !snapshot.items.mineOverdue.some((mine) => mine.id === item.id)
    ),
  ];
  const items = (
    overdue.length
      ? overdue
      : [...snapshot.items.mineToday, ...snapshot.items.mineUpcoming]
  ).filter((item, index, all) => all.findIndex((entry) => entry.id === item.id) === index);

  if (!items.length) return null;

  return (
    <div className="mt-2 space-y-1.5">
      {items.slice(0, 8).map((item: WorkItemFact) => (
        <button
          key={item.id}
          type="button"
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0B0B0D] px-2.5 py-1.5 text-left text-xs hover:border-[#FF7A00]/40"
          onClick={() => onOpen(item.href)}
        >
          <span className="truncate text-[#F5F5F5]">{item.name}</span>
          <span className="shrink-0 text-[#A1A1AA]">
            {item.dueDate || item.boardName}
          </span>
        </button>
      ))}
      <button
        type="button"
        className="text-[11px] text-[#FFC300] underline-offset-2 hover:underline"
        onClick={() => onOpen(snapshot.myWorkHref)}
      >
        Open My Work
      </button>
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
    <div className="mt-2 rounded-xl border border-white/10 bg-[#0B0B0D] p-2">
      <p className="font-medium">{String(output.title || "Confirm action")}</p>
      <p className="mt-1 text-xs text-[#A1A1AA]">{String(output.summary || "")}</p>
      <Button
        type="button"
        size="sm"
        className="mt-2 bg-[#FF7A00] text-white hover:bg-[#FF5A1F]"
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
