-- Shared file objects + rich-text bodies. Paths stay under attachments bucket:
-- {workspace_id}/{owner_type}/{owner_id}/{stamp}-{safeName}

ALTER TABLE public.board_items
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.item_comments
  ADD COLUMN IF NOT EXISTS body_html text,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.channel_messages
  ADD COLUMN IF NOT EXISTS body_html text;

ALTER TABLE public.ai_runs
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.file_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  owner_type text NOT NULL
    CHECK (owner_type IN (
      'item',
      'item_comment',
      'channel_message',
      'mail_message',
      'broadcast',
      'assistant'
    )),
  owner_id uuid NOT NULL,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_file_objects_workspace
  ON public.file_objects (workspace_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_file_objects_owner
  ON public.file_objects (owner_type, owner_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.file_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_objects FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members can view workspace files" ON public.file_objects;
CREATE POLICY "Members can view workspace files"
  ON public.file_objects FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Members can insert workspace files" ON public.file_objects;
CREATE POLICY "Members can insert workspace files"
  ON public.file_objects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Members can update workspace files" ON public.file_objects;
CREATE POLICY "Members can update workspace files"
  ON public.file_objects FOR UPDATE
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())))
  WITH CHECK (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Members can delete workspace files" ON public.file_objects;
CREATE POLICY "Members can delete workspace files"
  ON public.file_objects FOR DELETE
  TO authenticated
  USING (
    public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_objects TO authenticated;

COMMENT ON TABLE public.file_objects IS
  'Tenant-scoped files in the attachments bucket. Do not fake item_id for non-item owners.';
