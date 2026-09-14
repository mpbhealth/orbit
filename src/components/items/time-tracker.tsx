"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Play,
  Pause,
  Square,
  Plus,
  Clock,
  Trash2,
  Loader2,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { formatRelativeTime } from "@/lib/utils/dates";
import { cn } from "@/lib/utils/cn";
import type { TimeEntryWithUser } from "@/types/app.types";
import { mapProfilesById } from "@/lib/db/profile-map";
import { updateEstimatedTime } from "@/lib/actions/items";

interface TimeTrackerProps {
  itemId: string;
  estimatedMinutes?: number | null;
  canEdit: boolean;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function parseDuration(input: string): number | null {
  const normalized = input.toLowerCase().trim();

  // Try parsing as just a number (assume minutes)
  if (/^\d+$/.test(normalized)) {
    return parseInt(normalized, 10);
  }

  // Parse formats like "2h", "30m", "2h 30m", "2:30"
  let totalMinutes = 0;

  // Match hours and minutes format like "2h 30m"
  const hmMatch = normalized.match(
    /(\d+)\s*h(?:ours?)?(?:\s*(\d+)\s*m(?:ins?)?)?/
  );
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

export function TimeTracker({
  itemId,
  estimatedMinutes,
  canEdit,
}: TimeTrackerProps) {
  const supabase = useSupabaseClient();
  const { user } = useUser();
  const [entries, setEntries] = useState<TimeEntryWithUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [runningEntry, setRunningEntry] = useState<TimeEntryWithUser | null>(
    null
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Manual entry dialog state
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [manualDuration, setManualDuration] = useState("");
  const [manualDescription, setManualDescription] = useState("");
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [estimateDraft, setEstimateDraft] = useState(
    estimatedMinutes ? formatDuration(estimatedMinutes) : ""
  );
  const [savingEstimate, setSavingEstimate] = useState(false);

  // Calculate total logged time
  const totalMinutes = entries.reduce(
    (sum, e) => sum + (e.is_running ? 0 : e.duration_minutes),
    0
  );
  const runningMinutes = Math.floor(elapsedSeconds / 60);
  const totalWithRunning = totalMinutes + runningMinutes;

  const progress =
    estimatedMinutes && estimatedMinutes > 0
      ? Math.min(100, (totalWithRunning / estimatedMinutes) * 100)
      : null;

  // Fetch time entries
  useEffect(() => {
    const fetchEntries = async () => {
      setIsLoading(true);

      const { data, error } = await supabase
        .from("time_entries")
        .select("*")
        .eq("item_id", itemId)
        .order("created_at", { ascending: false });

      if (!error && data) {
        const users = await mapProfilesById(
          supabase,
          data.map((entry) => entry.user_id)
        );
        const typedData = data.map((entry) => ({
          ...entry,
          user: users.get(entry.user_id),
        })) as TimeEntryWithUser[];
        setEntries(typedData);

        // Check for running timer
        const running = typedData.find(
          (e) => e.is_running && e.user_id === user?.id
        );
        if (running) {
          setRunningEntry(running);
          const startedAt = new Date(running.started_at!);
          setElapsedSeconds(
            Math.floor((Date.now() - startedAt.getTime()) / 1000)
          );
        }
      }

      setIsLoading(false);
    };

    fetchEntries();
  }, [itemId, supabase, user?.id]);

  // Timer effect
  useEffect(() => {
    if (!runningEntry) return;

    const interval = setInterval(() => {
      const startedAt = new Date(runningEntry.started_at!);
      setElapsedSeconds(Math.floor((Date.now() - startedAt.getTime()) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [runningEntry]);

  const formatElapsedTime = useCallback(() => {
    const hours = Math.floor(elapsedSeconds / 3600);
    const minutes = Math.floor((elapsedSeconds % 3600) / 60);
    const seconds = elapsedSeconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds
        .toString()
        .padStart(2, "0")}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  }, [elapsedSeconds]);

  const handleStartTimer = async () => {
    if (!user) return;

    // Stop any other running timer first
    if (runningEntry) {
      await handleStopTimer();
    }

    const { data, error } = await supabase
      .from("time_entries")
      .insert({
        item_id: itemId,
        user_id: user.id,
        duration_minutes: 0,
        started_at: new Date().toISOString(),
        is_running: true,
      })
      .select("*")
      .single();

    if (!error && data) {
      const users = await mapProfilesById(supabase, [data.user_id]);
      const typedData = {
        ...data,
        user: users.get(data.user_id),
      } as TimeEntryWithUser;
      setRunningEntry(typedData);
      setElapsedSeconds(0);
      setEntries((prev) => [typedData, ...prev]);
    }
  };

  const handleStopTimer = async () => {
    if (!runningEntry) return;

    const durationMinutes = Math.max(1, Math.ceil(elapsedSeconds / 60));

    const { data, error } = await supabase
      .from("time_entries")
      .update({
        is_running: false,
        ended_at: new Date().toISOString(),
        duration_minutes: durationMinutes,
      })
      .eq("id", runningEntry.id)
      .select("*")
      .single();

    if (!error && data) {
      const users = await mapProfilesById(supabase, [data.user_id]);
      const typedData = {
        ...data,
        user: users.get(data.user_id),
      } as TimeEntryWithUser;
      setEntries((prev) =>
        prev.map((e) => (e.id === typedData.id ? typedData : e))
      );
    }

    setRunningEntry(null);
    setElapsedSeconds(0);
  };

  const handleAddManualEntry = async () => {
    if (!user || !manualDuration) return;

    const durationMinutes = parseDuration(manualDuration);
    if (!durationMinutes || durationMinutes <= 0) return;

    setIsAddingEntry(true);

    const { data, error } = await supabase
      .from("time_entries")
      .insert({
        item_id: itemId,
        user_id: user.id,
        duration_minutes: durationMinutes,
        description: manualDescription || null,
        started_at: new Date().toISOString(),
        ended_at: new Date().toISOString(),
        is_running: false,
      })
      .select("*")
      .single();

    if (!error && data) {
      const users = await mapProfilesById(supabase, [data.user_id]);
      const typedData = {
        ...data,
        user: users.get(data.user_id),
      } as TimeEntryWithUser;
      setEntries((prev) => [typedData, ...prev]);
    }

    setIsAddingEntry(false);
    setIsAddDialogOpen(false);
    setManualDuration("");
    setManualDescription("");
  };

  const handleDeleteEntry = async (entryId: string) => {
    const { error } = await supabase
      .from("time_entries")
      .delete()
      .eq("id", entryId);

    if (!error) {
      setEntries((prev) => prev.filter((e) => e.id !== entryId));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium" data-testid="time-logged">
            {formatDuration(totalWithRunning)} logged
          </span>
          {canEdit ? (
            <form
              className="flex items-center gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const minutes = parseDuration(estimateDraft);
                setSavingEstimate(true);
                await updateEstimatedTime(itemId, minutes);
                setSavingEstimate(false);
              }}
            >
              <span className="text-sm text-muted-foreground">/</span>
              <Input
                value={estimateDraft}
                onChange={(event) => setEstimateDraft(event.target.value)}
                placeholder="Estimate"
                className="h-7 w-24 text-xs"
                aria-label="Estimated time"
              />
              <Button type="submit" size="sm" variant="ghost" className="h-7 px-2" disabled={savingEstimate}>
                Save
              </Button>
            </form>
          ) : (
            estimatedMinutes != null && (
              <span className="text-sm text-muted-foreground">
                / {formatDuration(estimatedMinutes)} estimated
              </span>
            )
          )}
        </div>
      </div>

      {/* Progress bar */}
      {progress !== null && (
        <div className="space-y-1">
          <Progress
            value={progress}
            className={cn(
              "h-2",
              progress > 100 && "[&>div]:bg-destructive"
            )}
          />
          <p className="text-xs text-muted-foreground text-right">
            {Math.round(progress)}%
            {progress > 100 && " (over estimate)"}
          </p>
        </div>
      )}

      {/* Running timer */}
      {runningEntry && (
        <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/20">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Timer className="h-5 w-5 text-primary animate-pulse" />
            </div>
            <span className="font-mono text-lg font-medium">
              {formatElapsedTime()}
            </span>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleStopTimer}
          >
            <Square className="h-4 w-4 mr-2" />
            Stop
          </Button>
        </div>
      )}

      {/* Timer controls */}
      {canEdit && !runningEntry && (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={handleStartTimer}
          >
            <Play className="h-4 w-4 mr-2" />
            Start Timer
          </Button>

          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="flex-1">
                <Plus className="h-4 w-4 mr-2" />
                Log Time
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Log Time</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Duration</label>
                  <Input
                    placeholder="e.g., 30m, 2h, 1h 30m"
                    value={manualDuration}
                    onChange={(e) => setManualDuration(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Enter time as minutes (30), hours and minutes (1h 30m), or
                    colon format (1:30)
                  </p>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">
                    Description (optional)
                  </label>
                  <Textarea
                    placeholder="What did you work on?"
                    value={manualDescription}
                    onChange={(e) => setManualDescription(e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setIsAddDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleAddManualEntry}
                    disabled={
                      !manualDuration ||
                      !parseDuration(manualDuration) ||
                      isAddingEntry
                    }
                  >
                    {isAddingEntry ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Log Time"
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* Time entries list */}
      {entries.length > 0 && (
        <ScrollArea className="max-h-[250px]">
          <div className="space-y-2">
            {entries
              .filter((e) => !e.is_running)
              .map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 group"
                >
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={entry.user?.avatar_url || undefined} />
                    <AvatarFallback className="text-[10px]">
                      {entry.user?.full_name?.charAt(0) || "?"}
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formatDuration(entry.duration_minutes)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatRelativeTime(entry.created_at)}
                      </span>
                    </div>
                    {entry.description && (
                      <p className="text-xs text-muted-foreground truncate">
                        {entry.description}
                      </p>
                    )}
                  </div>

                  {canEdit && entry.user_id === user?.id && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 opacity-0 group-hover:opacity-100"
                      onClick={() => handleDeleteEntry(entry.id)}
                    >
                      <Trash2 className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  )}
                </div>
              ))}
          </div>
        </ScrollArea>
      )}

      {/* Empty state */}
      {entries.filter((e) => !e.is_running).length === 0 && !runningEntry && (
        <p className="text-sm text-muted-foreground text-center py-2">
          No time logged yet
        </p>
      )}
    </div>
  );
}




