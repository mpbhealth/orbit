import { getLesson, lessonIdForPath } from "@/lib/learn";
import { searchOrbit } from "@/lib/search/orbit";
import type { createClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/lib/utils/permissions";

export type AssistantTurnContext = {
  workspaceId: string;
  userId: string;
  role?: WorkspaceRole;
  pathname?: string;
  query?: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
};

export async function buildAssistantSystemPrompt(ctx: AssistantTurnContext): Promise<string> {
  const lessonId = lessonIdForPath(ctx.pathname || "/");
  const lesson = lessonId ? getLesson(lessonId) : undefined;
  const searchHits =
    ctx.query && ctx.query.length >= 2
      ? await searchOrbit({
          supabase: ctx.supabase,
          query: ctx.query,
          workspaceId: ctx.workspaceId,
        })
      : [];

  return [
    "You are the Orbit assistant for this workspace.",
    "Use tools instead of inventing boards, items, or URLs.",
    "Reads and navigation can run immediately.",
    "Sending a channel message, notification email, or mailbox draft must go through a confirmation card — do not claim you already sent it.",
    "Never mix Resend (Orbit notifications) with a connected Outlook/Gmail mailbox.",
    `Workspace role: ${ctx.role || "member"}.`,
    ctx.pathname ? `Current page: ${ctx.pathname}.` : "",
    lesson
      ? `Help for this page (${lesson.id}): ${lesson.title}. ${lesson.summary}`
      : "",
    searchHits.length
      ? `Recent find hits: ${searchHits
          .map((hit) => `${hit.type}:${hit.label} -> ${hit.href}`)
          .join("; ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}
