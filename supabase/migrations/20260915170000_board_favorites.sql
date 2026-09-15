-- Per-user board favorites plus stable board order in the workspace panel.
SET lock_timeout = '5s';

ALTER TABLE public.boards
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0;

UPDATE public.boards AS b
SET position = sub.rn
FROM (
  SELECT
    id,
    (ROW_NUMBER() OVER (PARTITION BY workspace_id ORDER BY created_at ASC) - 1)::integer AS rn
  FROM public.boards
) AS sub
WHERE b.id = sub.id
  AND b.position = 0;

CREATE INDEX IF NOT EXISTS idx_boards_workspace_position
  ON public.boards (workspace_id, position)
  WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.board_favorites (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  board_id UUID NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, board_id)
);

CREATE INDEX IF NOT EXISTS idx_board_favorites_workspace_user
  ON public.board_favorites (workspace_id, user_id);

ALTER TABLE public.board_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_favorites FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.board_favorites FROM PUBLIC, anon;
GRANT SELECT, INSERT, DELETE ON public.board_favorites TO authenticated;
REVOKE UPDATE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.board_favorites FROM authenticated;

DROP POLICY IF EXISTS "Members select own favorites" ON public.board_favorites;
CREATE POLICY "Members select own favorites"
  ON public.board_favorites FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Members insert own favorites" ON public.board_favorites;
CREATE POLICY "Members insert own favorites"
  ON public.board_favorites FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    AND public.can_view_board(board_id, (SELECT auth.uid()))
    AND EXISTS (
      SELECT 1
      FROM public.boards b
      WHERE b.id = board_id
        AND b.workspace_id = board_favorites.workspace_id
    )
  );

DROP POLICY IF EXISTS "Members delete own favorites" ON public.board_favorites;
CREATE POLICY "Members delete own favorites"
  ON public.board_favorites FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

NOTIFY pgrst, 'reload schema';
