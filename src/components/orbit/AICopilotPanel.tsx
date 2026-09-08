"use client";

import { AssistantChat } from "@/components/assistant/assistant-chat";

interface AICopilotPanelProps {
  onClose: () => void;
  boardId?: string;
  groupId?: string;
}

/** Dock slot kept for Shift Handoff / old imports — same engine as the bubble. */
export function AICopilotPanel({ onClose }: AICopilotPanelProps) {
  return <AssistantChat variant="dock" onClose={onClose} />;
}
