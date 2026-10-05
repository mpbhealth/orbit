-- Learning Center progress: per-user lessons, tours, tips, checklist.
-- Rollback: DROP TABLE public.user_help_state; DROP POLICY ... (owner-only, no tenant fan-out)

SET lock_timeout = '5s';

CREATE TABLE IF NOT EXISTS public.user_help_state (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  completed_lessons TEXT[] NOT NULL DEFAULT '{}',
  completed_tours TEXT[] NOT NULL DEFAULT '{}',
  dismissed_tips TEXT[] NOT NULL DEFAULT '{}',
  checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_lesson_versions JSONB NOT NULL DEFAULT '{}'::jsonb,
  onboarding_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.user_help_state IS
  'Per-user Learning Center progress, page tours, dismissed tips, and onboarding completion.';

ALTER TABLE public.user_help_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own help state" ON public.user_help_state;
CREATE POLICY "Users can read own help state"
  ON public.user_help_state
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own help state" ON public.user_help_state;
CREATE POLICY "Users can insert own help state"
  ON public.user_help_state
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own help state" ON public.user_help_state;
CREATE POLICY "Users can update own help state"
  ON public.user_help_state
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE ON public.user_help_state TO authenticated;
REVOKE ALL ON public.user_help_state FROM anon;

DROP TRIGGER IF EXISTS update_user_help_state_updated_at ON public.user_help_state;
CREATE TRIGGER update_user_help_state_updated_at
  BEFORE UPDATE ON public.user_help_state
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
