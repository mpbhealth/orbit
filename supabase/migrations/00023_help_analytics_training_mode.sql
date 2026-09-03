-- Learning Center pass: workspace training mode + privacy-safe help counters.
-- No user_id on counts. Increment only via SECURITY DEFINER RPC (membership-checked).
-- Rollback:
--   DROP FUNCTION IF EXISTS public.increment_help_event(uuid, text, text);
--   DROP FUNCTION IF EXISTS public.set_workspace_training_mode(uuid, boolean);
--   DROP TABLE IF EXISTS public.help_event_counts;
--   ALTER TABLE public.workspaces DROP COLUMN IF EXISTS training_mode;

SET lock_timeout = '5s';

ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS training_mode boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.workspaces.training_mode IS
  'When true, this workspace is a practice space. UI shows a banner; tours are not forced.';

CREATE TABLE IF NOT EXISTS public.help_event_counts (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT ((timezone('utc', now()))::date),
  event_name text NOT NULL,
  subject_id text NOT NULL,
  count integer NOT NULL DEFAULT 0,
  CONSTRAINT help_event_counts_pkey PRIMARY KEY (workspace_id, day, event_name, subject_id),
  CONSTRAINT help_event_counts_event_name_chk
    CHECK (event_name IN ('lesson_complete', 'tour_complete', 'tour_skip')),
  CONSTRAINT help_event_counts_subject_id_chk
    CHECK (subject_id ~ '^[a-z0-9][a-z0-9._-]{0,79}$'),
  CONSTRAINT help_event_counts_count_chk CHECK (count >= 0)
);

COMMENT ON TABLE public.help_event_counts IS
  'Daily workspace-scoped Learning Center counters. No user identifiers.';

ALTER TABLE public.help_event_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.help_event_counts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workspace admins can read help analytics" ON public.help_event_counts;
CREATE POLICY "Workspace admins can read help analytics"
  ON public.help_event_counts
  FOR SELECT
  TO authenticated
  USING (can_manage_workspace(workspace_id, (SELECT auth.uid())));

REVOKE ALL ON public.help_event_counts FROM PUBLIC;
REVOKE ALL ON public.help_event_counts FROM anon;
REVOKE ALL ON public.help_event_counts FROM authenticated;
GRANT SELECT ON public.help_event_counts TO authenticated;

CREATE OR REPLACE FUNCTION public.increment_help_event(
  p_workspace_id uuid,
  p_event_name text,
  p_subject_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF p_event_name NOT IN ('lesson_complete', 'tour_complete', 'tour_skip') THEN
    RAISE EXCEPTION 'invalid help event';
  END IF;

  IF p_subject_id IS NULL OR p_subject_id !~ '^[a-z0-9][a-z0-9._-]{0,79}$' THEN
    RAISE EXCEPTION 'invalid help subject';
  END IF;

  IF NOT is_workspace_member(p_workspace_id, (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'not a member';
  END IF;

  INSERT INTO public.help_event_counts (workspace_id, day, event_name, subject_id, count)
  VALUES (
    p_workspace_id,
    (timezone('utc', now()))::date,
    p_event_name,
    p_subject_id,
    1
  )
  ON CONFLICT (workspace_id, day, event_name, subject_id)
  DO UPDATE SET count = public.help_event_counts.count + 1;
END;
$$;

COMMENT ON FUNCTION public.increment_help_event(uuid, text, text) IS
  'Atomically increment a privacy-safe help counter for the caller''s workspace. No user_id stored.';

CREATE OR REPLACE FUNCTION public.set_workspace_training_mode(
  p_workspace_id uuid,
  p_enabled boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF NOT can_manage_workspace(p_workspace_id, (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  UPDATE public.workspaces
  SET training_mode = p_enabled
  WHERE id = p_workspace_id;

  RETURN FOUND;
END;
$$;

COMMENT ON FUNCTION public.set_workspace_training_mode(uuid, boolean) IS
  'Owner/admin toggle for workspace training_mode. Does not grant general workspace UPDATE.';

REVOKE ALL ON FUNCTION public.increment_help_event(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.increment_help_event(uuid, text, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.increment_help_event(uuid, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.set_workspace_training_mode(uuid, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_workspace_training_mode(uuid, boolean) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_workspace_training_mode(uuid, boolean) TO authenticated;
