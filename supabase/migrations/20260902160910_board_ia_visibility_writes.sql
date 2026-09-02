-- Private boards must fail closed on writes, not only SELECT.
CREATE OR REPLACE FUNCTION public.can_edit_board_items(b_id UUID, uid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  b_role TEXT;
BEGIN
  IF public.is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  IF NOT public.can_view_board(b_id, uid) THEN
    RETURN FALSE;
  END IF;

  SELECT workspace_id INTO ws_id FROM public.boards WHERE id = b_id;
  IF ws_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT role::TEXT INTO ws_role
  FROM public.workspace_memberships
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';

  IF ws_role IN ('owner', 'admin', 'member') THEN
    RETURN TRUE;
  END IF;

  SELECT role::TEXT INTO b_role
  FROM public.board_memberships
  WHERE board_id = b_id AND user_id = uid;

  RETURN b_role IN ('admin', 'member');
END;
$$;

CREATE OR REPLACE FUNCTION public.can_edit_board(b_id UUID, uid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  IF public.is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  IF NOT public.can_view_board(b_id, uid) THEN
    RETURN FALSE;
  END IF;

  SELECT workspace_id INTO ws_id FROM public.boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;

  SELECT role::TEXT INTO ws_role FROM public.workspace_memberships
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';

  IF ws_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;

  SELECT * INTO bm FROM public.board_memberships WHERE board_id = b_id AND user_id = uid;
  IF bm IS NOT NULL THEN
    RETURN bm.can_edit;
  END IF;

  RETURN ws_role = 'member';
END;
$$;

CREATE OR REPLACE FUNCTION public.can_comment_board(b_id UUID, uid UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  IF public.is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  IF NOT public.can_view_board(b_id, uid) THEN
    RETURN FALSE;
  END IF;

  SELECT workspace_id INTO ws_id FROM public.boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;

  SELECT role::TEXT INTO ws_role FROM public.workspace_memberships
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';

  IF ws_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;

  SELECT * INTO bm FROM public.board_memberships WHERE board_id = b_id AND user_id = uid;
  IF bm IS NOT NULL THEN
    RETURN bm.can_comment;
  END IF;

  RETURN ws_role IN ('member', 'viewer');
END;
$$;

NOTIFY pgrst, 'reload schema';
