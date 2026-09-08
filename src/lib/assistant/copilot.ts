import { generateText } from "ai";
import { getAssistantModel } from "./provider";

type CopilotAction =
  | "summarize"
  | "daily-digest"
  | "generate-tasks"
  | "risk-radar"
  | "automation-from-english"
  | "rewrite";

function systemPrompt(action: CopilotAction): string {
  switch (action) {
    case "summarize":
      return "Summarize project discussion as bullet points: decisions, actions, blockers.";
    case "daily-digest":
      return "Write a short daily digest: completed work, new tasks, deadlines, team notes.";
    case "generate-tasks":
      return `Extract distinct tasks as JSON array: [{ "name": "...", "priority": "high|medium|low", "dependencies": [] }]`;
    case "risk-radar":
      return "Identify overdue items, blockers, and mitigations, prioritized by severity.";
    case "automation-from-english":
      return "Convert English into JSON { trigger, conditions, actions }. Output JSON only.";
    case "rewrite":
      return "Rewrite the text to be clear, professional, and concise without changing meaning.";
    default:
      return "You are a helpful Orbit project assistant.";
  }
}

export async function runLegacyCopilot(
  action: CopilotAction,
  prompt: string,
  workspaceId?: string
): Promise<string> {
  const provider = await getAssistantModel(workspaceId);
  if (!provider) {
    return `Assistant is not set up yet. A workspace admin can add it under Settings → Inbox.\n\nRequest: ${prompt.slice(0, 120)}`;
  }

  const result = await generateText({
    model: provider.model,
    system: systemPrompt(action),
    prompt,
  });
  return result.text;
}
