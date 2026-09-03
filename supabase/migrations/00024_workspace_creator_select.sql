-- First-run: a signed-in user must be able to read a workspace they just
-- created (INSERT ... RETURNING) even if membership is not visible yet.

DROP POLICY IF EXISTS "Creators can view their workspaces" ON public.workspaces;

CREATE POLICY "Creators can view their workspaces"
  ON public.workspaces
  FOR SELECT
  USING (created_by = (SELECT auth.uid()));
