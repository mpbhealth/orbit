-- Align live schema with queries staff testing already hits:
-- 1) user FKs currently point at auth.users, so PostgREST cannot embed profiles
-- 2) board_memberships is missing permission columns the settings UI writes
-- 3) column_restrictions and station_sessions were never applied (00010 / 00014 skipped)

SET lock_timeout = '5s';

ALTER TABLE public.board_memberships
  ADD COLUMN IF NOT EXISTS can_edit BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS can_comment BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS can_view BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workspace_memberships_profile_fkey'
  ) THEN
    ALTER TABLE public.workspace_memberships
      ADD CONSTRAINT workspace_memberships_profile_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'board_memberships_profile_fkey'
  ) THEN
    ALTER TABLE public.board_memberships
      ADD CONSTRAINT board_memberships_profile_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'activity_log_profile_fkey'
  ) THEN
    ALTER TABLE public.activity_log
      ADD CONSTRAINT activity_log_profile_fkey
      FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'item_comments_profile_fkey'
  ) THEN
    ALTER TABLE public.item_comments
      ADD CONSTRAINT item_comments_profile_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'channel_messages_profile_fkey'
  ) THEN
    ALTER TABLE public.channel_messages
      ADD CONSTRAINT channel_messages_profile_fkey
      FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'time_entries_profile_fkey'
  ) THEN
    ALTER TABLE public.time_entries
      ADD CONSTRAINT time_entries_profile_fkey
      FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.column_restrictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  column_id UUID NOT NULL REFERENCES public.board_columns(id) ON DELETE CASCADE,
  role public.board_role NOT NULL,
  can_view BOOLEAN NOT NULL DEFAULT true,
  can_edit BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_column_restrictions_unique
  ON public.column_restrictions(column_id, role);
CREATE INDEX IF NOT EXISTS idx_column_restrictions_column
  ON public.column_restrictions(column_id);

ALTER TABLE public.column_restrictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workspace members can view column restrictions" ON public.column_restrictions;
CREATE POLICY "Workspace members can view column restrictions"
  ON public.column_restrictions FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.board_columns bc
      JOIN public.boards b ON b.id = bc.board_id
      WHERE bc.id = column_restrictions.column_id
        AND public.is_workspace_member(b.workspace_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS "Admins can manage column restrictions" ON public.column_restrictions;
CREATE POLICY "Admins can manage column restrictions"
  ON public.column_restrictions FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.board_columns bc
      JOIN public.boards b ON b.id = bc.board_id
      WHERE bc.id = column_restrictions.column_id
        AND public.can_manage_workspace(b.workspace_id, auth.uid())
    )
  );

CREATE TABLE IF NOT EXISTS public.station_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.user_stations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_minutes INTEGER GENERATED ALWAYS AS (
    CASE
      WHEN ended_at IS NOT NULL
      THEN (EXTRACT(EPOCH FROM (ended_at - started_at)) / 60)::integer
      ELSE NULL
    END
  ) STORED,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_station_sessions_station ON public.station_sessions(station_id);
CREATE INDEX IF NOT EXISTS idx_station_sessions_user ON public.station_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_station_sessions_active
  ON public.station_sessions(user_id, ended_at)
  WHERE ended_at IS NULL;

ALTER TABLE public.station_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own sessions" ON public.station_sessions;
CREATE POLICY "Users can view own sessions"
  ON public.station_sessions FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can create own sessions" ON public.station_sessions;
CREATE POLICY "Users can create own sessions"
  ON public.station_sessions FOR INSERT
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can update own sessions" ON public.station_sessions;
CREATE POLICY "Users can update own sessions"
  ON public.station_sessions FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.column_restrictions TO authenticated;
GRANT ALL ON TABLE public.column_restrictions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.station_sessions TO authenticated;
GRANT ALL ON TABLE public.station_sessions TO service_role;

NOTIFY pgrst, 'reload schema';
