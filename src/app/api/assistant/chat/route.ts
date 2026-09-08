import {
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import {
  buildAssistantSystemPrompt,
  createAssistantTools,
  ensureAssistantThread,
  getAssistantModel,
  persistAssistantTurn,
} from "@/lib/assistant";
import { rateLimit, RATE_LIMIT_CONFIGS } from "@/lib/utils/rate-limit";

export const maxDuration = 60;

export async function POST(request: Request) {
  const body = await request.json();
  const workspaceId = String(body.workspaceId || "");
  const pathname = typeof body.pathname === "string" ? body.pathname : undefined;
  const messages = (body.messages || []) as UIMessage[];

  if (!workspaceId) {
    return Response.json({ error: "workspaceId required" }, { status: 400 });
  }

  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return Response.json({ error: access.error }, { status: 401 });
  }

  const limited = rateLimit(request as unknown as Request, RATE_LIMIT_CONFIGS.ai, access.user.id);
  if (limited) return limited;

  const provider = await getAssistantModel(workspaceId);
  if (!provider) {
    return Response.json(
      { error: "Assistant is not set up. Open Settings → Inbox to add a key." },
      { status: 503 }
    );
  }

  const lastUserText = [...messages]
    .reverse()
    .find((m) => m.role === "user")
    ?.parts?.filter((p) => p.type === "text")
    .map((p) => ("text" in p ? p.text : ""))
    .join(" ");

  const ctx = {
    workspaceId,
    userId: access.user.id,
    role: access.role,
    pathname,
    query: lastUserText,
    supabase: access.supabase,
  };

  const threadId = await ensureAssistantThread({
    supabase: access.supabase,
    workspaceId,
    userId: access.user.id,
    threadId: typeof body.threadId === "string" ? body.threadId : undefined,
    title: lastUserText?.slice(0, 80),
  });

  const result = streamText({
    model: provider.model,
    system: await buildAssistantSystemPrompt(ctx),
    messages: await convertToModelMessages(messages),
    tools: createAssistantTools(ctx),
    stopWhen: stepCountIs(8),
    onFinish: async ({ text }) => {
      await persistAssistantTurn({
        supabase: access.supabase,
        threadId,
        messages: [
          ...messages,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            parts: [{ type: "text", text }],
          },
        ],
      });
    },
  });

  return result.toUIMessageStreamResponse({
    headers: { "x-assistant-thread-id": threadId },
  });
}
