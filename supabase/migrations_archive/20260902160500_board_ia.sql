-- Wave 1 Slice 3: board folders, visibility, appearance, duplicate, recycle-bin RPCs
SET lock_timeout = '5s';

DO $$
BEGIN
  CREATE TYPE public.board_visibility AS ENUM ('workspace', 'private', 'shareable');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS public.board_folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT board_folders_name_len CHECK (char_length(name) BETWEEN 1 AND 80)
);

CREATE INDEX IF NOT EXISTS idx_board_folders_workspace_position
  ON public.board_folders (workspace_id, position);

ALTER TABLE public.boards
  ADD COLUMN IF NOT EXISTS folder_id UUID REFERENCES public.board_folders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS visibility public.board_visibility NOT NULL DEFAULT 'workspace',
  ADD COLUMN IF NOT EXISTS color TEXT,
  ADD COLUMN IF NOT EXISTS icon TEXT;

ALTER TABLE public.boards
  DROP CONSTRAINT IF EXISTS boards_color_hex;

ALTER TABLE public.boards
  ADD CONSTRAINT boards_color_hex
  CHECK (color IS NULL OR color ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE public.boards
  DROP CONSTRAINT IF EXISTS boards_icon_len;

ALTER TABLE public.boards
  ADD CONSTRAINT boards_icon_len
  CHECK (icon IS NULL OR char_length(icon) <= 40);

CREATE INDEX IF NOT EXISTS idx_boards_folder_active
  ON public.boards (workspace_id, folder_id)
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.can_view_board(b_id UUID, uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.boards b
    WHERE b.id = b_id
      AND public.is_workspace_member(b.workspace_id, uid)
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
  );
$$;

CREATE OR REPLACE FUNCTION public.get_board_from_item(i_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT board_id FROM public.board_items WHERE id = i_id;
$$;

CREATE OR REPLACE FUNCTION public.soft_delete_board(b_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  ws_id UUID;
  owner_id UUID;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT workspace_id, created_by INTO ws_id, owner_id
  FROM public.boards
  WHERE id = b_id;

  IF ws_id IS NULL THEN
    RAISE EXCEPTION 'Board not found';
  END IF;

  IF NOT (
    public.can_manage_workspace(ws_id, uid)
    OR owner_id = uid
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.boards SET deleted_at = NOW() WHERE id = b_id;
  UPDATE public.board_groups SET deleted_at = NOW() WHERE board_id = b_id;
  UPDATE public.board_items SET deleted_at = NOW() WHERE board_id = b_id;
  UPDATE public.item_comments SET deleted_at = NOW()
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
  UPDATE public.item_attachments SET deleted_at = NOW()
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_board(b_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  ws_id UUID;
  owner_id UUID;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT workspace_id, created_by INTO ws_id, owner_id
  FROM public.boards
  WHERE id = b_id;

  IF ws_id IS NULL THEN
    RAISE EXCEPTION 'Board not found';
  END IF;

  IF NOT (
    public.can_manage_workspace(ws_id, uid)
    OR owner_id = uid
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.boards SET deleted_at = NULL WHERE id = b_id;
  UPDATE public.board_groups SET deleted_at = NULL WHERE board_id = b_id;
  UPDATE public.board_items SET deleted_at = NULL WHERE board_id = b_id;
  UPDATE public.item_comments SET deleted_at = NULL
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
  UPDATE public.item_attachments SET deleted_at = NULL
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.duplicate_board(
  source_id UUID,
  new_name TEXT,
  include_items BOOLEAN DEFAULT true
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid UUID := auth.uid();
  src public.boards%ROWTYPE;
  new_id UUID;
  src_group public.board_groups%ROWTYPE;
  src_column public.board_columns%ROWTYPE;
  src_item public.board_items%ROWTYPE;
  mapped_group UUID;
  mapped_column UUID;
  mapped_item UUID;
  group_map JSONB := '{}'::jsonb;
  column_map JSONB := '{}'::jsonb;
  item_map JSONB := '{}'::jsonb;
  ws_role TEXT;
  copy_name TEXT;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO src
  FROM public.boards
  WHERE id = source_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Board not found';
  END IF;

  IF NOT public.can_view_board(source_id, uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  ws_role := public.workspace_role(src.workspace_id, uid);
  IF ws_role IS NULL OR ws_role = 'viewer' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  copy_name := COALESCE(NULLIF(btrim(new_name), ''), src.name || ' (copy)');

  INSERT INTO public.boards (
    workspace_id,
    name,
    description,
    created_by,
    folder_id,
    visibility,
    color,
    icon
  ) VALUES (
    src.workspace_id,
    copy_name,
    src.description,
    uid,
    src.folder_id,
    src.visibility,
    src.color,
    src.icon
  )
  RETURNING id INTO new_id;

  -- Insert triggers add default groups/columns; replace them with the source copy.
  DELETE FROM public.board_groups WHERE board_id = new_id;
  DELETE FROM public.board_columns WHERE board_id = new_id;

  FOR src_group IN
    SELECT * FROM public.board_groups
    WHERE board_id = source_id
      AND deleted_at IS NULL
    ORDER BY position
  LOOP
    INSERT INTO public.board_groups (board_id, name, position, color)
    VALUES (new_id, src_group.name, src_group.position, src_group.color)
    RETURNING id INTO mapped_group;
    group_map := group_map || jsonb_build_object(src_group.id::text, mapped_group::text);
  END LOOP;

  FOR src_column IN
    SELECT * FROM public.board_columns
    WHERE board_id = source_id
    ORDER BY position
  LOOP
    INSERT INTO public.board_columns (board_id, key, name, type, config, position)
    VALUES (new_id, src_column.key, src_column.name, src_column.type, src_column.config, src_column.position)
    RETURNING id INTO mapped_column;
    column_map := column_map || jsonb_build_object(src_column.id::text, mapped_column::text);
  END LOOP;

  IF include_items THEN
    FOR src_item IN
      SELECT * FROM public.board_items
      WHERE board_id = source_id
        AND deleted_at IS NULL
      ORDER BY position
    LOOP
      mapped_group := (group_map ->> src_item.group_id::text)::uuid;
      IF mapped_group IS NULL THEN
        CONTINUE;
      END IF;

      INSERT INTO public.board_items (
        board_id,
        group_id,
        name,
        position,
        assignee_id,
        due_date,
        created_by
      ) VALUES (
        new_id,
        mapped_group,
        src_item.name,
        src_item.position,
        src_item.assignee_id,
        src_item.due_date,
        uid
      )
      RETURNING id INTO mapped_item;
      item_map := item_map || jsonb_build_object(src_item.id::text, mapped_item::text);
    END LOOP;

    INSERT INTO public.item_cells (item_id, column_id, value, updated_by)
    SELECT
      (item_map ->> c.item_id::text)::uuid,
      (column_map ->> c.column_id::text)::uuid,
      c.value,
      uid
    FROM public.item_cells c
    WHERE (item_map ? c.item_id::text)
      AND (column_map ? c.column_id::text);
  END IF;

  INSERT INTO public.board_views (board_id, name, owner_id, visibility, config)
  SELECT
    new_id,
    v.name,
    uid,
    v.visibility,
    v.config
  FROM public.board_views v
  WHERE v.board_id = source_id
    AND (v.visibility = 'shared' OR v.owner_id = uid);

  RETURN new_id;
END;
$$;

ALTER TABLE public.board_folders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workspace members can view folders" ON public.board_folders;
CREATE POLICY "Workspace members can view folders"
  ON public.board_folders FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Workspace members can create folders" ON public.board_folders;
CREATE POLICY "Workspace members can create folders"
  ON public.board_folders FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    AND public.workspace_role(workspace_id, (SELECT auth.uid())) IN ('owner', 'admin', 'member')
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Authorized users can update folders" ON public.board_folders;
CREATE POLICY "Authorized users can update folders"
  ON public.board_folders FOR UPDATE
  TO authenticated
  USING (
    public.can_manage_workspace(workspace_id, (SELECT auth.uid()))
    OR created_by = (SELECT auth.uid())
  )
  WITH CHECK (
    public.can_manage_workspace(workspace_id, (SELECT auth.uid()))
    OR created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Authorized users can delete folders" ON public.board_folders;
CREATE POLICY "Authorized users can delete folders"
  ON public.board_folders FOR DELETE
  TO authenticated
  USING (
    public.can_manage_workspace(workspace_id, (SELECT auth.uid()))
    OR created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Workspace members can view boards" ON public.boards;
DROP POLICY IF EXISTS "Members can view visible boards" ON public.boards;
CREATE POLICY "Members can view visible boards"
  ON public.boards FOR SELECT
  TO authenticated
  USING (public.can_view_board(id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "View board groups" ON public.board_groups;
CREATE POLICY "View board groups"
  ON public.board_groups FOR SELECT
  TO authenticated
  USING (public.can_view_board(board_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "View board columns" ON public.board_columns;
CREATE POLICY "View board columns"
  ON public.board_columns FOR SELECT
  TO authenticated
  USING (public.can_view_board(board_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "View board items" ON public.board_items;
CREATE POLICY "View board items"
  ON public.board_items FOR SELECT
  TO authenticated
  USING (public.can_view_board(board_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "View board memberships" ON public.board_memberships;
CREATE POLICY "View board memberships"
  ON public.board_memberships FOR SELECT
  TO authenticated
  USING (public.can_view_board(board_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "View item cells" ON public.item_cells;
CREATE POLICY "View item cells"
  ON public.item_cells FOR SELECT
  TO authenticated
  USING (public.can_view_board(public.get_board_from_item(item_id), (SELECT auth.uid())));

DROP POLICY IF EXISTS "View item comments" ON public.item_comments;
CREATE POLICY "View item comments"
  ON public.item_comments FOR SELECT
  TO authenticated
  USING (public.can_view_board(public.get_board_from_item(item_id), (SELECT auth.uid())));

DROP POLICY IF EXISTS "View item attachments" ON public.item_attachments;
CREATE POLICY "View item attachments"
  ON public.item_attachments FOR SELECT
  TO authenticated
  USING (public.can_view_board(public.get_board_from_item(item_id), (SELECT auth.uid())));

DROP POLICY IF EXISTS "Users can view own private views" ON public.board_views;
CREATE POLICY "Users can view own private views"
  ON public.board_views FOR SELECT
  TO authenticated
  USING (
    owner_id = (SELECT auth.uid())
    OR (
      visibility = 'shared'::public.view_visibility
      AND public.can_view_board(board_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can create views" ON public.board_views;
CREATE POLICY "Users can create views"
  ON public.board_views FOR INSERT
  TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND public.can_view_board(board_id, (SELECT auth.uid()))
  );

REVOKE ALL ON FUNCTION public.can_view_board(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_board_from_item(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.duplicate_board(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_board(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_board_from_item(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.duplicate_board(UUID, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_board(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.restore_board(UUID) TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.board_folders TO authenticated;

NOTIFY pgrst, 'reload schema';
