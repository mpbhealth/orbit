"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { DefaultChatTransport } from "ai";
import { useChat } from "@ai-sdk/react";
import { useWorkspace } from "@/providers/workspace-provider";

type Shell = "bubble" | "dock" | null;

type AssistantContextValue = {
  open: boolean;
  shell: Shell;
  openAssistant: (shell: Exclude<Shell, null>) => void;
  closeAssistant: () => void;
  toggleAssistant: (shell: Exclude<Shell, null>) => void;
  chat: ReturnType<typeof useChat>;
  workspaceId?: string;
};

const AssistantContext = createContext<AssistantContextValue | null>(null);

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { currentWorkspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [shell, setShell] = useState<Shell>(null);
  const workspaceId = currentWorkspace?.id;

  const chat = useChat({
    transport: new DefaultChatTransport({
      api: "/api/assistant/chat",
      body: () => ({
        workspaceId,
        pathname,
      }),
    }),
  });

  const openAssistant = useCallback((next: Exclude<Shell, null>) => {
    setShell(next);
    setOpen(true);
  }, []);

  const closeAssistant = useCallback(() => {
    setOpen(false);
    setShell(null);
  }, []);

  const toggleAssistant = useCallback((next: Exclude<Shell, null>) => {
    setOpen((current) => {
      if (current && shell === next) {
        setShell(null);
        return false;
      }
      setShell(next);
      return true;
    });
  }, [shell]);

  const value = useMemo(
    () => ({
      open,
      shell,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      chat,
      workspaceId,
    }),
    [open, shell, openAssistant, closeAssistant, toggleAssistant, chat, workspaceId]
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant() {
  const value = useContext(AssistantContext);
  if (!value) {
    throw new Error("useAssistant must be used within AssistantProvider");
  }
  return value;
}
