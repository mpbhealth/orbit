"use server";

import { revalidatePath } from "next/cache";
import { createClient, getUser } from "@/lib/supabase/server";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import {
  isHelpEventName,
  isHelpSubjectId,
  summarizeHelpEvents,
  type HelpAnalyticsRow,
  type HelpAnalyticsSummary,
  type HelpEventName,
} from "@/lib/learn/analytics";
import { EMPTY_HELP_STATE, type ChecklistState, type UserHelpState } from "@/lib/learn/types";

async function incrementHelpEvent(
  workspaceId: string | undefined,
  eventName: HelpEventName,
  subjectId: string
) {
  if (!workspaceId || !isHelpEventName(eventName) || !isHelpSubjectId(subjectId)) {
    return;
  }

  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return;

  const { error } = await access.supabase.rpc("increment_help_event", {
    p_workspace_id: workspaceId,
    p_event_name: eventName,
    p_subject_id: subjectId,
  });

  if (error) {
    console.error("Error incrementing help event:", error);
  }
}

function asHelpState(row: Record<string, unknown> | null, userId: string): UserHelpState {
  if (!row) {
    return { ...EMPTY_HELP_STATE, user_id: userId };
  }

  const versions = row.completed_lesson_versions;
  return {
    user_id: String(row.user_id ?? userId),
    completed_lessons: Array.isArray(row.completed_lessons) ? (row.completed_lessons as string[]) : [],
    completed_tours: Array.isArray(row.completed_tours) ? (row.completed_tours as string[]) : [],
    dismissed_tips: Array.isArray(row.dismissed_tips) ? (row.dismissed_tips as string[]) : [],
    checklist: (row.checklist && typeof row.checklist === "object" ? row.checklist : {}) as ChecklistState,
    completed_lesson_versions:
      versions && typeof versions === "object" && !Array.isArray(versions)
        ? (versions as Record<string, number>)
        : {},
    onboarding_completed_at: (row.onboarding_completed_at as string | null) ?? null,
    learn_mode: Boolean(row.learn_mode),
    updated_at: String(row.updated_at ?? ""),
  };
}

async function readOrCreateState(): Promise<UserHelpState | null> {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    console.error("Error reading help state:", error);
  }

  if (data) {
    return asHelpState(data as Record<string, unknown>, user.id);
  }

  const { data: created, error: insertError } = await supabase
    .from("user_help_state")
    .insert({ user_id: user.id })
    .select("*")
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      const { data: retry } = await supabase
        .from("user_help_state")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      return asHelpState((retry as Record<string, unknown> | null) ?? null, user.id);
    }
    console.error("Error creating help state:", insertError);
    return { ...EMPTY_HELP_STATE, user_id: user.id };
  }

  return asHelpState(created as Record<string, unknown>, user.id);
}

export async function getHelpState(): Promise<UserHelpState | null> {
  return readOrCreateState();
}

export async function completeLesson(
  lessonId: string,
  version = 1,
  workspaceId?: string
): Promise<UserHelpState | null> {
  const state = await readOrCreateState();
  const user = await getUser();
  if (!state || !user) return null;

  const firstComplete = !state.completed_lessons.includes(lessonId);
  const lessons = firstComplete
    ? [...state.completed_lessons, lessonId]
    : state.completed_lessons;
  const versions = { ...state.completed_lesson_versions, [lessonId]: version };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .update({
      completed_lessons: lessons,
      completed_lesson_versions: versions,
    })
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("Error completing lesson:", error);
    return state;
  }

  if (firstComplete) {
    await incrementHelpEvent(workspaceId, "lesson_complete", lessonId);
  }

  revalidatePath("/learn");
  return asHelpState(data as Record<string, unknown>, user.id);
}

export async function completeTour(
  tourId: string,
  options?: { skipped?: boolean; workspaceId?: string }
): Promise<UserHelpState | null> {
  const state = await readOrCreateState();
  const user = await getUser();
  if (!state || !user) return null;

  const firstComplete = !state.completed_tours.includes(tourId);
  const tours = firstComplete ? [...state.completed_tours, tourId] : state.completed_tours;
  const checklist = { ...state.checklist };
  if (tourId === "welcome.station-dock") {
    checklist.tour = true;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .update({ completed_tours: tours, checklist })
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("Error completing tour:", error);
    return state;
  }

  if (firstComplete) {
    await incrementHelpEvent(
      options?.workspaceId,
      options?.skipped ? "tour_skip" : "tour_complete",
      tourId
    );
  }

  revalidatePath("/learn");
  return asHelpState(data as Record<string, unknown>, user.id);
}

export async function getHelpAnalytics(
  workspaceId: string,
  days = 14
): Promise<HelpAnalyticsSummary | null> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) return null;

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - Math.max(1, days));
  const sinceDay = since.toISOString().slice(0, 10);

  const { data, error } = await access.supabase
    .from("help_event_counts")
    .select("day, event_name, subject_id, count")
    .eq("workspace_id", workspaceId)
    .gte("day", sinceDay)
    .order("day", { ascending: false });

  if (error) {
    console.error("Error reading help analytics:", error);
    return summarizeHelpEvents([], days);
  }

  const rows = (data ?? []).filter(
    (row): row is HelpAnalyticsRow =>
      isHelpEventName(row.event_name) && typeof row.count === "number"
  );

  return summarizeHelpEvents(rows, days);
}

export async function dismissTip(tipId: string): Promise<UserHelpState | null> {
  const state = await readOrCreateState();
  const user = await getUser();
  if (!state || !user) return null;

  const tips = state.dismissed_tips.includes(tipId)
    ? state.dismissed_tips
    : [...state.dismissed_tips, tipId];
  const nextState = { ...state, dismissed_tips: tips };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .update({ dismissed_tips: tips })
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("Error dismissing tip:", error);
    return nextState;
  }

  return asHelpState(data as Record<string, unknown>, user.id);
}

export async function updateChecklist(
  itemId: string,
  done: boolean
): Promise<UserHelpState | null> {
  const state = await readOrCreateState();
  const user = await getUser();
  if (!state || !user) return null;

  const checklist = { ...state.checklist, [itemId]: done };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .update({ checklist })
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("Error updating checklist:", error);
    return state;
  }

  revalidatePath("/learn");
  revalidatePath("/workspaces", "layout");
  return asHelpState(data as Record<string, unknown>, user.id);
}

export async function setLearnMode(enabled: boolean): Promise<UserHelpState | null> {
  const state = await readOrCreateState();
  const user = await getUser();
  if (!state || !user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .update({ learn_mode: enabled })
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("Error setting learn mode:", error);
    return { ...state, learn_mode: enabled };
  }

  return asHelpState(data as Record<string, unknown>, user.id);
}

export async function markOnboardingComplete(): Promise<UserHelpState | null> {
  const state = await readOrCreateState();
  const user = await getUser();
  if (!state || !user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_help_state")
    .update({
      onboarding_completed_at: state.onboarding_completed_at ?? new Date().toISOString(),
      checklist: { ...state.checklist, role: true },
    })
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error) {
    console.error("Error marking onboarding complete:", error);
    return state;
  }

  revalidatePath("/learn");
  return asHelpState(data as Record<string, unknown>, user.id);
}
