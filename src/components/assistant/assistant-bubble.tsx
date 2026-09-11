"use client";

import dynamic from "next/dynamic";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useAssistant } from "./assistant-provider";

const AssistantChat = dynamic(
  () => import("./assistant-chat").then((mod) => mod.AssistantChat),
  { ssr: false }
);

export function AssistantBubble() {
  const { open, shell, toggleAssistant, closeAssistant } = useAssistant();
  const panelOpen = open && shell === "bubble";

  return (
    <div className="pointer-events-none fixed bottom-24 right-4 z-40 hidden lg:block">
      {panelOpen ? (
        <div className="pointer-events-auto mb-3 animate-slide-up">
          <AssistantChat variant="bubble" onClose={closeAssistant} />
        </div>
      ) : null}
      <button
        type="button"
        aria-label="Open assistant"
        onClick={() => toggleAssistant("bubble")}
        className={cn(
          "pointer-events-auto ml-auto flex h-12 w-12 items-center justify-center rounded-full",
          "bg-violet-600 text-white shadow-lg shadow-violet-600/30",
          "hover:bg-violet-500"
        )}
      >
        <Sparkles className="h-5 w-5" />
      </button>
    </div>
  );
}
