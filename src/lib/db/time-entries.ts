import { createClient } from "@/lib/supabase/server";
import { mapProfilesById } from "@/lib/db/profile-map";
import type { TimeEntry } from "@/types/database.types";
import type { TimeEntryWithUser } from "@/types/app.types";

/**
 * Get all time entries for an item
 */
export async function getItemTimeEntries(itemId: string): Promise<TimeEntryWithUser[]> {
  const supabase = await createClient();

  const { data: entries, error } = await supabase
    .from("time_entries")
    .select("*")
    .eq("item_id", itemId)
    .order("created_at", { ascending: false });

  if (error || !entries) {
    return [];
  }

  const users = await mapProfilesById(
    supabase,
    entries.map((entry) => entry.user_id)
  );

  return entries.map((entry) => ({
    ...entry,
    user: users.get(entry.user_id) as TimeEntryWithUser["user"],
  }));
}

/**
 * Get total time logged for an item in minutes
 */
export async function getItemTotalTime(itemId: string): Promise<number> {
  const supabase = await createClient();

  const { data: entries } = await supabase
    .from("time_entries")
    .select("duration_minutes")
    .eq("item_id", itemId);

  return (entries || []).reduce((sum, e) => sum + e.duration_minutes, 0);
}

/**
 * Get running timer for a user (if any)
 */
export async function getRunningTimer(userId: string): Promise<TimeEntry | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("time_entries")
    .select("*")
    .eq("user_id", userId)
    .eq("is_running", true)
    .single();

  if (error || !data) {
    return null;
  }

  return data;
}

/**
 * Start a timer for an item
 */
export async function startTimer(
  itemId: string,
  userId: string,
  description?: string
): Promise<TimeEntry | null> {
  const supabase = await createClient();

  // Stop any existing running timer first
  await stopTimer(userId);

  const { data, error } = await supabase
    .from("time_entries")
    .insert({
      item_id: itemId,
      user_id: userId,
      duration_minutes: 0,
      description: description || null,
      started_at: new Date().toISOString(),
      is_running: true,
    })
    .select()
    .single();

  if (error) {
    console.error("Error starting timer:", error);
    return null;
  }

  return data;
}

/**
 * Stop the running timer for a user
 */
export async function stopTimer(userId: string): Promise<TimeEntry | null> {
  const supabase = await createClient();

  // Find running timer
  const { data: runningTimer } = await supabase
    .from("time_entries")
    .select("*")
    .eq("user_id", userId)
    .eq("is_running", true)
    .single();

  if (!runningTimer) {
    return null;
  }

  // Calculate duration
  const startedAt = new Date(runningTimer.started_at!);
  const now = new Date();
  const durationMinutes = Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 60000));

  // Update the entry
  const { data, error } = await supabase
    .from("time_entries")
    .update({
      is_running: false,
      ended_at: now.toISOString(),
      duration_minutes: durationMinutes,
    })
    .eq("id", runningTimer.id)
    .select()
    .single();

  if (error) {
    console.error("Error stopping timer:", error);
    return null;
  }

  return data;
}

/**
 * Add a manual time entry
 */
export async function addTimeEntry(
  itemId: string,
  userId: string,
  durationMinutes: number,
  description?: string,
  date?: Date
): Promise<TimeEntry | null> {
  const supabase = await createClient();

  const entryDate = date || new Date();

  const { data, error } = await supabase
    .from("time_entries")
    .insert({
      item_id: itemId,
      user_id: userId,
      duration_minutes: durationMinutes,
      description: description || null,
      started_at: entryDate.toISOString(),
      ended_at: entryDate.toISOString(),
      is_running: false,
    })
    .select()
    .single();

  if (error) {
    console.error("Error adding time entry:", error);
    return null;
  }

  return data;
}

/**
 * Update a time entry
 */
export async function updateTimeEntry(
  entryId: string,
  updates: {
    duration_minutes?: number;
    description?: string | null;
  }
): Promise<TimeEntry | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("time_entries")
    .update(updates)
    .eq("id", entryId)
    .select()
    .single();

  if (error) {
    console.error("Error updating time entry:", error);
    return null;
  }

  return data;
}

/**
 * Delete a time entry
 */
export async function deleteTimeEntry(entryId: string): Promise<boolean> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("time_entries")
    .delete()
    .eq("id", entryId);

  return !error;
}

/**
 * Get time logged by user in a date range
 */
export async function getUserTimeInRange(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<number> {
  const supabase = await createClient();

  const { data: entries } = await supabase
    .from("time_entries")
    .select("duration_minutes")
    .eq("user_id", userId)
    .gte("started_at", startDate.toISOString())
    .lte("started_at", endDate.toISOString());

  return (entries || []).reduce((sum, e) => sum + e.duration_minutes, 0);
}

/**
 * Get time entries for a board in a date range
 */
export async function getBoardTimeEntries(
  boardId: string,
  startDate?: Date,
  endDate?: Date
): Promise<TimeEntryWithUser[]> {
  const supabase = await createClient();

  let query = supabase
    .from("time_entries")
    .select(`
      *,
      item:board_items!time_entries_item_id_fkey (
        id,
        name,
        board_id
      )
    `)
    .order("started_at", { ascending: false });

  if (startDate) {
    query = query.gte("started_at", startDate.toISOString());
  }
  if (endDate) {
    query = query.lte("started_at", endDate.toISOString());
  }

  const { data, error } = await query;

  if (error || !data) {
    return [];
  }

  const users = await mapProfilesById(
    supabase,
    data.map((entry) => entry.user_id)
  );

  return (data as any[])
    .filter((entry) => entry.item?.board_id === boardId)
    .map((entry) => ({
      ...entry,
      user: users.get(entry.user_id),
    }));
}

/**
 * Format minutes as human-readable string
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

/**
 * Parse duration string to minutes (e.g., "2h 30m" -> 150)
 */
export function parseDuration(input: string): number | null {
  const normalized = input.toLowerCase().trim();
  
  // Try parsing as just a number (assume minutes)
  if (/^\d+$/.test(normalized)) {
    return parseInt(normalized, 10);
  }

  // Parse formats like "2h", "30m", "2h 30m", "2:30"
  let totalMinutes = 0;

  // Match hours and minutes format like "2h 30m"
  const hmMatch = normalized.match(/(\d+)\s*h(?:ours?)?(?:\s*(\d+)\s*m(?:ins?)?)?/);
  if (hmMatch) {
    totalMinutes += parseInt(hmMatch[1], 10) * 60;
    if (hmMatch[2]) {
      totalMinutes += parseInt(hmMatch[2], 10);
    }
    return totalMinutes;
  }

  // Match just minutes like "30m"
  const mMatch = normalized.match(/^(\d+)\s*m(?:ins?)?$/);
  if (mMatch) {
    return parseInt(mMatch[1], 10);
  }

  // Match colon format like "2:30"
  const colonMatch = normalized.match(/^(\d+):(\d+)$/);
  if (colonMatch) {
    return parseInt(colonMatch[1], 10) * 60 + parseInt(colonMatch[2], 10);
  }

  return null;
}




