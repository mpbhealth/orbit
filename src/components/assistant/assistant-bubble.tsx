"use client";

import { Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils/cn";
import { AssistantChat } from "./assistant-chat";
import { useAssistant } from "./assistant-provider";

export function AssistantBubble() {
  const { open, shell, toggleAssistant, closeAssistant } = useAssistant();
  const panelOpen = open && shell === "bubble";

  return (
    <div className="pointer-events-none fixed bottom-24 right-4 z-40 hidden lg:block">
      <AnimatePresence>
        {panelOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="pointer-events-auto mb-3"
          >
            <AssistantChat variant="bubble" onClose={closeAssistant} />
          </motion.div>
        ) : null}
      </AnimatePresence>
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
