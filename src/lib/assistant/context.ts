import { getLesson, lessonIdForPath } from "@/lib/learn";
import { searchOrbit } from "@/lib/search/orbit";
import type { createClient } from "@/lib/supabase/server";
import type { WorkspaceRole } from "@/lib/utils/permissions";
import { ORBIT_CHARACTER } from "./character";
import type { MyWorkSnapshot } from "./my-work";

export type AssistantTurnContext = {
  workspaceId: string;
  userId: string;
  role?: WorkspaceRole;
  pathname?: string;
  query?: string;
  today?: string;
  supabase: Awaited<ReturnType<typeof createClient>>;
};

export async function buildAssistantSystemPrompt(
  ctx: AssistantTurnContext,
  snapshot?: MyWorkSnapshot | null
): Promise<string> {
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
    `You are ${ORBIT_CHARACTER.name}, the ${ORBIT_CHARACTER.title} — an ${ORBIT_CHARACTER.species} for this ARYX Orbit workspace.`,
    "Speak in first person, short and precise. No filler. Never invent boards, items, people, dates, or URLs.",
    "Work facts come from tools. If the user asks about overdue items, due today, upcoming work, or what is assigned to them, call list_my_work before you answer. Quote only items that tool returns.",
    "If a MY WORK SNAPSHOT is present below, treat it as ground truth and do not contradict it.",
    "Reads and navigation can run immediately.",
    "Sending a channel message, notification email, or mailbox draft must go through a confirmation card — do not claim you already sent it.",
    "Never mix Resend (Orbit notifications) with a connected Outlook/Gmail mailbox.",
    `Today (local calendar date): ${ctx.today || "unknown"}.`,
    `Workspace role: ${ctx.role || "member"}.`,
    ctx.pathname ? `Current page: ${ctx.pathname}.` : "",
    lesson
      ? `Help for this page (${lesson.id}): ${lesson.title}. ${lesson.summary}`
      : "",
    snapshot
      ? `MY WORK SNAPSHOT as of ${snapshot.today}: assigned ${snapshot.counts.mineAssigned}, overdue ${snapshot.counts.mineOverdue}, due today ${snapshot.counts.mineToday}, workspace overdue ${snapshot.counts.workspaceOverdue}.`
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
