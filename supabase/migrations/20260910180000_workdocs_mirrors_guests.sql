-- Wave 3: Workdocs, connect/mirror/doc columns, board-scoped guests.
-- Guests authenticate; they are not workspace members and do not see other boards.

ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'connect';
ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'mirror';
ALTER TYPE public.column_type ADD VALUE IF NOT EXISTS 'doc';

CREATE TABLE IF NOT EXISTS public.work_docs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'Untitled',
  content text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 1,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_work_docs_workspace
  ON public.work_docs (workspace_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.board_guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id uuid NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  email text NOT NULL,
  user_id uuid REFERENCES public.profiles(id),
  token text NOT NULL UNIQUE,
  invited_by uuid NOT NULL REFERENCES public.profiles(id),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (board_id, email)
);

CREATE INDEX IF NOT EXISTS idx_board_guests_board
  ON public.board_guests (board_id);
CREATE INDEX IF NOT EXISTS idx_board_guests_user
  ON public.board_guests (user_id)
  WHERE user_id IS NOT NULL AND accepted_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.is_board_guest(b_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.board_guests g
    WHERE g.board_id = b_id
      AND g.user_id = uid
      AND g.accepted_at IS NOT NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_guest(ws_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.board_guests g
    JOIN public.boards b ON b.id = g.board_id
    WHERE b.workspace_id = ws_id
      AND g.user_id = uid
      AND g.accepted_at IS NOT NULL
      AND b.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.can_view_board(b_id uuid, uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.boards b
    WHERE b.id = b_id
      AND (
        public.is_board_guest(b.id, uid)
        OR (
          public.is_workspace_member(b.workspace_id, uid)
          AND (
            b.visibility IS DISTINCT FROM 'private'::public.board_visibility
            OR b.created_by = uid
            OR public.can_manage_workspace(b.workspace_id, uid)
            OR EXISTS (
              SELECT 1
              FROM public.board_memberships m
              WHERE m.board_id = b.id
                AND m.user_id = uid
            )
          )
        )
      )
  );
$$;

ALTER TABLE public.work_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_docs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.board_guests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_guests FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members and board guests can read docs" ON public.work_docs;
CREATE POLICY "Members and board guests can read docs"
  ON public.work_docs FOR SELECT
  TO authenticated
  USING (
    public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    OR public.is_workspace_guest(workspace_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Members can write docs" ON public.work_docs;
CREATE POLICY "Members can write docs"
  ON public.work_docs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Members can update docs" ON public.work_docs;
CREATE POLICY "Members can update docs"
  ON public.work_docs FOR UPDATE
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())))
  WITH CHECK (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Members can delete docs" ON public.work_docs;
CREATE POLICY "Members can delete docs"
  ON public.work_docs FOR DELETE
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Managers can read board guests" ON public.board_guests;
CREATE POLICY "Managers can read board guests"
  ON public.board_guests FOR SELECT
  TO authenticated
  USING (
    public.can_view_board(board_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Managers can invite board guests" ON public.board_guests;
CREATE POLICY "Managers can invite board guests"
  ON public.board_guests FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_manage_workspace(
      (SELECT workspace_id FROM public.boards WHERE id = board_id),
      (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = board_id AND b.created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Managers can update board guests" ON public.board_guests;
CREATE POLICY "Managers can update board guests"
  ON public.board_guests FOR UPDATE
  TO authenticated
  USING (
    public.can_manage_workspace(
      (SELECT workspace_id FROM public.boards WHERE id = board_id),
      (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = board_id AND b.created_by = (SELECT auth.uid())
    )
    OR (user_id = (SELECT auth.uid()) AND accepted_at IS NULL)
  )
  WITH CHECK (
    public.can_manage_workspace(
      (SELECT workspace_id FROM public.boards WHERE id = board_id),
      (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = board_id AND b.created_by = (SELECT auth.uid())
    )
    OR (user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Managers can delete board guests" ON public.board_guests;
CREATE POLICY "Managers can delete board guests"
  ON public.board_guests FOR DELETE
  TO authenticated
  USING (
    public.can_manage_workspace(
      (SELECT workspace_id FROM public.boards WHERE id = board_id),
      (SELECT auth.uid())
    )
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = board_id AND b.created_by = (SELECT auth.uid())
    )
  );

REVOKE ALL ON FUNCTION public.is_board_guest(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_workspace_guest(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_board_guest(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_guest(uuid, uuid) TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.work_docs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.board_guests TO authenticated;

DROP POLICY IF EXISTS "Board guests can view workspace" ON public.workspaces;
CREATE POLICY "Board guests can view workspace"
  ON public.workspaces
  FOR SELECT
  TO authenticated
  USING (public.is_workspace_guest(id, (SELECT auth.uid())));
