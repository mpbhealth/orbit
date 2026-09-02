-- Replace default trigger groups/columns when duplicating a board.
-- Also revoke anon execute on Slice 3 helpers.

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

REVOKE ALL ON FUNCTION public.can_view_board(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_board_from_item(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.duplicate_board(UUID, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_view_board(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_board_from_item(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.duplicate_board(UUID, TEXT, BOOLEAN) TO authenticated;
