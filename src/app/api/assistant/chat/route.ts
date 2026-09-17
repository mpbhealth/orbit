import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import {
  ORBIT_NEEDS_KEY,
  buildAssistantSystemPrompt,
  classifyAssistantIntent,
  createAssistantTools,
  ensureAssistantThread,
  formatOrbitPageReply,
  formatOrbitWorkReply,
  getAssistantModel,
  loadMyWorkSnapshot,
  persistAssistantTurn,
  resolveTodayKey,
} from "@/lib/assistant";
import type { AssistantTurnContext } from "@/lib/assistant/context";
import type { MyWorkSnapshot } from "@/lib/assistant/my-work";
import { rateLimit, RATE_LIMIT_CONFIGS } from "@/lib/utils/rate-limit";

export const maxDuration = 60;

function orbitReplyResponse(input: {
  text: string;
  threadId: string;
  messages: UIMessage[];
  supabase: AssistantTurnContext["supabase"];
  snapshot?: MyWorkSnapshot;
}) {
  const assistantMessage: UIMessage = {
    id: crypto.randomUUID(),
    role: "assistant",
    parts: [{ type: "text", text: input.text }],
  };

  const stream = createUIMessageStream({
    originalMessages: input.messages,
    execute: ({ writer }) => {
      const id = "orbit-text";
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: input.text });
      writer.write({ type: "text-end", id });
      if (input.snapshot) {
        writer.write({ type: "data-orbit-work", data: input.snapshot });
      }
    },
    onFinish: async ({ messages }) => {
      await persistAssistantTurn({
        supabase: input.supabase,
        threadId: input.threadId,
        messages: messages.length ? messages : [...input.messages, assistantMessage],
      });
    },
  });

  return createUIMessageStreamResponse({
    stream,
    headers: { "x-assistant-thread-id": input.threadId },
  });
}

export async function POST(request: Request) {
  const body = await request.json();
  const workspaceId = String(body.workspaceId || "");
  const pathname = typeof body.pathname === "string" ? body.pathname : undefined;
  const today = resolveTodayKey(typeof body.today === "string" ? body.today : undefined);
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
    today,
    supabase: access.supabase,
  };

  const threadId = await ensureAssistantThread({
    supabase: access.supabase,
    workspaceId,
    userId: access.user.id,
    threadId: typeof body.threadId === "string" ? body.threadId : undefined,
    title: lastUserText?.slice(0, 80),
  });

  const intent = classifyAssistantIntent(lastUserText || "");

  if (intent.kind === "my_work") {
    const snapshot = await loadMyWorkSnapshot(ctx, today);
    return orbitReplyResponse({
      text: formatOrbitWorkReply(snapshot, intent.bucket),
      threadId,
      messages,
      supabase: access.supabase,
      snapshot,
    });
  }

  if (intent.kind === "explain_page") {
    const page = formatOrbitPageReply(ctx);
    return orbitReplyResponse({
      text: page.text,
      threadId,
      messages,
      supabase: access.supabase,
    });
  }

  const provider = await getAssistantModel(workspaceId);
  if (!provider) {
    return orbitReplyResponse({
      text: ORBIT_NEEDS_KEY,
      threadId,
      messages,
      supabase: access.supabase,
    });
  }

  const result = streamText({
    model: provider.model,
    system: await buildAssistantSystemPrompt(ctx),
    messages: await convertToModelMessages(messages),
    tools: createAssistantTools(ctx),
    temperature: 0,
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
