-- Running timers persist duration_minutes = 0 until stopped.
ALTER TABLE public.time_entries
  DROP CONSTRAINT IF EXISTS time_entries_duration_minutes_check;

ALTER TABLE public.time_entries
  ADD CONSTRAINT time_entries_duration_minutes_check
  CHECK (duration_minutes >= 0);
