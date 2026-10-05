-- Monday dump import: source ledger, jobs, and extra column types.

ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'hour';
ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'week';
ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'location';
ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'formula';

ALTER TABLE public.boards
  ADD COLUMN IF NOT EXISTS external_source text,
  ADD COLUMN IF NOT EXISTS external_id text;

ALTER TABLE public.board_items
  ADD COLUMN IF NOT EXISTS external_source text,
  ADD COLUMN IF NOT EXISTS external_id text;

ALTER TABLE public.item_comments
  ADD COLUMN IF NOT EXISTS external_source text,
  ADD COLUMN IF NOT EXISTS external_id text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_boards_external_source
  ON public.boards (workspace_id, external_source, external_id)
  WHERE external_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_board_items_external_source
  ON public.board_items (board_id, external_source, external_id)
  WHERE external_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_item_comments_external_source
  ON public.item_comments (item_id, external_source, external_id)
  WHERE external_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source text NOT NULL DEFAULT 'monday',
  status text NOT NULL DEFAULT 'preview'
    CHECK (status IN ('preview', 'committing', 'done', 'failed')),
  stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_import_jobs_workspace
  ON public.import_jobs (workspace_id, created_at DESC);

ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_jobs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view import jobs" ON public.import_jobs;
CREATE POLICY "Members can view import jobs"
  ON public.import_jobs FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can insert import jobs" ON public.import_jobs;
CREATE POLICY "Admins can insert import jobs"
  ON public.import_jobs FOR INSERT
  TO authenticated
  WITH CHECK (public.can_manage_workspace(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Admins can update import jobs" ON public.import_jobs;
CREATE POLICY "Admins can update import jobs"
  ON public.import_jobs FOR UPDATE
  TO authenticated
  USING (public.can_manage_workspace(workspace_id, (SELECT auth.uid())))
  WITH CHECK (public.can_manage_workspace(workspace_id, (SELECT auth.uid())));

GRANT SELECT, INSERT, UPDATE ON public.import_jobs TO authenticated;

COMMENT ON TABLE public.import_jobs IS
  'Workspace dump imports. stats is counts only — no PII.';
