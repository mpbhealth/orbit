-- Phase 2.2: Board Templates
-- Enables saving boards as templates and creating boards from templates

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE board_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  template_json JSONB NOT NULL,
  -- template_json structure:
  -- {
  --   "groups": [{ "name": "...", "color": "...", "position": 0 }],
  --   "columns": [{ "key": "...", "name": "...", "type": "...", "config": {}, "position": 0 }],
  --   "sampleItems": [{ "name": "...", "groupIndex": 0, "cells": {} }]
  -- }
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_board_templates_workspace ON board_templates(workspace_id);
CREATE INDEX idx_board_templates_created_by ON board_templates(created_by);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update updated_at on board_templates
CREATE TRIGGER update_board_templates_updated_at
  BEFORE UPDATE ON board_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE board_templates ENABLE ROW LEVEL SECURITY;

-- Workspace members can view templates
CREATE POLICY "Workspace members can view templates"
  ON board_templates FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

-- Only admins/owners can create templates
CREATE POLICY "Admins can create templates"
  ON board_templates FOR INSERT
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid())
    AND created_by = auth.uid()
  );

-- Only admins/owners can update templates
CREATE POLICY "Admins can update templates"
  ON board_templates FOR UPDATE
  USING (can_manage_workspace(workspace_id, auth.uid()))
  WITH CHECK (can_manage_workspace(workspace_id, auth.uid()));

-- Only admins/owners can delete templates
CREATE POLICY "Admins can delete templates"
  ON board_templates FOR DELETE
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Create a board from a template
 */
CREATE OR REPLACE FUNCTION create_board_from_template(
  p_template_id UUID,
  p_board_name TEXT,
  p_workspace_id UUID
)
RETURNS UUID AS $$
DECLARE
  v_template board_templates;
  v_board_id UUID;
  v_group_mapping JSONB := '{}';
  v_column_mapping JSONB := '{}';
  v_group JSONB;
  v_column JSONB;
  v_item JSONB;
  v_new_group_id UUID;
  v_new_column_id UUID;
BEGIN
  -- Get template
  SELECT * INTO v_template FROM board_templates WHERE id = p_template_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found';
  END IF;

  -- Create board (triggers will create default groups/columns, we'll replace them)
  INSERT INTO boards (workspace_id, name, description, created_by)
  VALUES (p_workspace_id, p_board_name, NULL, auth.uid())
  RETURNING id INTO v_board_id;

  -- Delete default groups and columns
  DELETE FROM board_groups WHERE board_id = v_board_id;
  DELETE FROM board_columns WHERE board_id = v_board_id;

  -- Create groups from template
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
    
    -- Map template group index to new group id
    v_group_mapping := v_group_mapping || jsonb_build_object(
      (v_group->>'position')::TEXT, v_new_group_id
    );
  END LOOP;

  -- Create columns from template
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
    
    -- Map template column key to new column id
    v_column_mapping := v_column_mapping || jsonb_build_object(
      v_column->>'key', v_new_column_id
    );
  END LOOP;

  -- Create sample items if present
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
            auth.uid()
          )
          RETURNING id INTO v_new_item_id;

          -- Create cells for this item
          FOR v_cell_key, v_cell_value IN SELECT * FROM jsonb_each(v_item->'cells')
          LOOP
            DECLARE
              v_target_column_id UUID := (v_column_mapping->>v_cell_key)::UUID;
            BEGIN
              IF v_target_column_id IS NOT NULL THEN
                INSERT INTO item_cells (item_id, column_id, value, updated_by)
                VALUES (v_new_item_id, v_target_column_id, v_cell_value, auth.uid());
              END IF;
            END;
          END LOOP;
        END IF;
      END;
    END LOOP;
  END IF;

  RETURN v_board_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


