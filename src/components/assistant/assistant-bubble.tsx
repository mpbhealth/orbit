"use client";

import dynamic from "next/dynamic";
import { cn } from "@/lib/utils/cn";
import { useAssistant } from "./assistant-provider";
import { OrbitMark } from "./orbit-mark";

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
        aria-label="Open ARYX Navigator"
        onClick={() => toggleAssistant("bubble")}
        className={cn(
          "pointer-events-auto ml-auto flex h-14 w-14 items-center justify-center rounded-full",
          "bg-[#0B0B0D] text-white shadow-[0_10px_28px_rgba(255,122,0,0.35)]",
          "ring-1 ring-[#FF7A00]/50 hover:ring-[#FFC300]",
          panelOpen && "orbit-glow-pulse"
        )}
      >
        <OrbitMark size={40} spinning={!panelOpen} />
      </button>
    </div>
  );
}
