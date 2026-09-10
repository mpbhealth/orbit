-- create_board_from_template is called with the service role, so auth.uid() is
-- null. boards.created_by is NOT NULL — fall back to the template author.

CREATE OR REPLACE FUNCTION public.create_board_from_template(
  p_template_id uuid,
  p_board_name text,
  p_workspace_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_template board_templates;
  v_board_id UUID;
  v_created_by UUID;
  v_group_mapping JSONB := '{}';
  v_column_mapping JSONB := '{}';
  v_group JSONB;
  v_column JSONB;
  v_item JSONB;
  v_new_group_id UUID;
  v_new_column_id UUID;
BEGIN
  SELECT * INTO v_template FROM board_templates WHERE id = p_template_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found';
  END IF;

  v_created_by := coalesce(auth.uid(), v_template.created_by);
  IF v_created_by IS NULL THEN
    RAISE EXCEPTION 'Template is missing created_by';
  END IF;

  INSERT INTO boards (workspace_id, name, description, created_by)
  VALUES (p_workspace_id, p_board_name, NULL, v_created_by)
  RETURNING id INTO v_board_id;

  DELETE FROM board_groups WHERE board_id = v_board_id;
  DELETE FROM board_columns WHERE board_id = v_board_id;

  FOR v_group IN SELECT * FROM jsonb_array_elements(v_template.template_json->'groups')
  LOOP
    INSERT INTO board_groups (board_id, name, position, color)
    VALUES (
      v_board_id,
      v_group->>'name',
      (v_group->>'position')::INTEGER,
      v_group->>'color'
    )
    RETURNING id INTO v_new_group_id;

    v_group_mapping := v_group_mapping || jsonb_build_object(
      (v_group->>'position')::TEXT, v_new_group_id
    );
  END LOOP;

  FOR v_column IN SELECT * FROM jsonb_array_elements(v_template.template_json->'columns')
  LOOP
    INSERT INTO board_columns (board_id, key, name, type, config, position)
    VALUES (
      v_board_id,
      v_column->>'key',
      v_column->>'name',
      (v_column->>'type')::column_type,
      COALESCE(v_column->'config', '{}'::jsonb),
      (v_column->>'position')::INTEGER
    )
    RETURNING id INTO v_new_column_id;

    v_column_mapping := v_column_mapping || jsonb_build_object(
      v_column->>'key', v_new_column_id
    );
  END LOOP;

  IF v_template.template_json->'sampleItems' IS NOT NULL THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_template.template_json->'sampleItems')
    LOOP
      DECLARE
        v_new_item_id UUID;
        v_group_index TEXT := (v_item->>'groupIndex')::TEXT;
        v_target_group_id UUID := (v_group_mapping->>v_group_index)::UUID;
        v_cell_key TEXT;
        v_cell_value JSONB;
      BEGIN
        IF v_target_group_id IS NOT NULL THEN
          INSERT INTO board_items (board_id, group_id, name, position, created_by)
          VALUES (
            v_board_id,
            v_target_group_id,
            v_item->>'name',
            0,
            v_created_by
          )
          RETURNING id INTO v_new_item_id;

          FOR v_cell_key, v_cell_value IN SELECT * FROM jsonb_each(v_item->'cells')
          LOOP
            DECLARE
              v_target_column_id UUID := (v_column_mapping->>v_cell_key)::UUID;
            BEGIN
              IF v_target_column_id IS NOT NULL THEN
                INSERT INTO item_cells (item_id, column_id, value, updated_by)
                VALUES (v_new_item_id, v_target_column_id, v_cell_value, v_created_by);
              END IF;
            END;
          END LOOP;
        END IF;
      END;
    END LOOP;
  END IF;

  RETURN v_board_id;
END;
$function$;
