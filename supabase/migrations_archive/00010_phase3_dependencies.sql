-- Phase 3.2: Item Dependencies
-- Link tasks with blocking/blocked-by relationships for proper sequencing

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE dependency_type AS ENUM ('blocks', 'blocked_by', 'relates_to');

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE item_dependencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_item_id UUID NOT NULL REFERENCES board_items(id) ON DELETE CASCADE,
  target_item_id UUID NOT NULL REFERENCES board_items(id) ON DELETE CASCADE,
  type dependency_type NOT NULL DEFAULT 'blocks',
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(source_item_id, target_item_id)
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_item_dependencies_source ON item_dependencies(source_item_id);
CREATE INDEX idx_item_dependencies_target ON item_dependencies(target_item_id);
CREATE INDEX idx_item_dependencies_type ON item_dependencies(type);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Get all items that block a given item
 */
CREATE OR REPLACE FUNCTION get_blocking_items(p_item_id UUID)
RETURNS TABLE (
  dependency_id UUID,
  item_id UUID,
  item_name TEXT,
  dependency_type dependency_type
) AS $$
  SELECT 
    d.id as dependency_id,
    bi.id as item_id,
    bi.name as item_name,
    d.type as dependency_type
  FROM item_dependencies d
  JOIN board_items bi ON bi.id = d.source_item_id
  WHERE d.target_item_id = p_item_id
  AND d.type = 'blocks';
$$ LANGUAGE sql STABLE;

/**
 * Get all items that are blocked by a given item
 */
CREATE OR REPLACE FUNCTION get_blocked_items(p_item_id UUID)
RETURNS TABLE (
  dependency_id UUID,
  item_id UUID,
  item_name TEXT,
  dependency_type dependency_type
) AS $$
  SELECT 
    d.id as dependency_id,
    bi.id as item_id,
    bi.name as item_name,
    d.type as dependency_type
  FROM item_dependencies d
  JOIN board_items bi ON bi.id = d.target_item_id
  WHERE d.source_item_id = p_item_id
  AND d.type = 'blocks';
$$ LANGUAGE sql STABLE;

/**
 * Get all related items (relates_to dependencies)
 */
CREATE OR REPLACE FUNCTION get_related_items(p_item_id UUID)
RETURNS TABLE (
  dependency_id UUID,
  item_id UUID,
  item_name TEXT
) AS $$
  SELECT 
    d.id as dependency_id,
    CASE 
      WHEN d.source_item_id = p_item_id THEN d.target_item_id
      ELSE d.source_item_id
    END as item_id,
    bi.name as item_name
  FROM item_dependencies d
  JOIN board_items bi ON bi.id = CASE 
    WHEN d.source_item_id = p_item_id THEN d.target_item_id
    ELSE d.source_item_id
  END
  WHERE (d.source_item_id = p_item_id OR d.target_item_id = p_item_id)
  AND d.type = 'relates_to';
$$ LANGUAGE sql STABLE;

/**
 * Check if an item is blocked (has unfinished blocking items)
 */
CREATE OR REPLACE FUNCTION is_item_blocked(p_item_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_board_id UUID;
  v_status_column_id UUID;
BEGIN
  -- Get board_id from item
  SELECT board_id INTO v_board_id FROM board_items WHERE id = p_item_id;
  
  -- Find status column
  SELECT id INTO v_status_column_id 
  FROM board_columns 
  WHERE board_id = v_board_id AND key = 'status';
  
  -- Check for blocking items that are not done
  RETURN EXISTS (
    SELECT 1 
    FROM item_dependencies d
    JOIN board_items bi ON bi.id = d.source_item_id
    LEFT JOIN item_cells ic ON ic.item_id = bi.id AND ic.column_id = v_status_column_id
    WHERE d.target_item_id = p_item_id
    AND d.type = 'blocks'
    AND (ic.value IS NULL OR ic.value->>'optionId' != 'done')
  );
END;
$$ LANGUAGE plpgsql STABLE;

/**
 * Get blocking items count for an item
 */
CREATE OR REPLACE FUNCTION get_blocking_count(p_item_id UUID)
RETURNS INTEGER AS $$
  SELECT COUNT(*)::INTEGER 
  FROM item_dependencies 
  WHERE target_item_id = p_item_id AND type = 'blocks';
$$ LANGUAGE sql STABLE;

/**
 * Get blocked items count for an item
 */
CREATE OR REPLACE FUNCTION get_blocked_count(p_item_id UUID)
RETURNS INTEGER AS $$
  SELECT COUNT(*)::INTEGER 
  FROM item_dependencies 
  WHERE source_item_id = p_item_id AND type = 'blocks';
$$ LANGUAGE sql STABLE;

/**
 * Prevent self-referencing dependencies
 */
CREATE OR REPLACE FUNCTION check_dependency_not_self()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.source_item_id = NEW.target_item_id THEN
    RAISE EXCEPTION 'Item cannot depend on itself';
  END IF;
  
  -- Ensure both items are in the same board
  IF NOT EXISTS (
    SELECT 1 FROM board_items s, board_items t
    WHERE s.id = NEW.source_item_id 
    AND t.id = NEW.target_item_id
    AND s.board_id = t.board_id
  ) THEN
    RAISE EXCEPTION 'Dependencies must be between items in the same board';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_item_dependencies_self
  BEFORE INSERT OR UPDATE ON item_dependencies
  FOR EACH ROW EXECUTE FUNCTION check_dependency_not_self();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE item_dependencies ENABLE ROW LEVEL SECURITY;

-- Users can view dependencies for items they can access
CREATE POLICY "Users can view dependencies for accessible items"
  ON item_dependencies FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM board_items bi
      JOIN boards b ON b.id = bi.board_id
      WHERE bi.id = item_dependencies.source_item_id
      AND is_workspace_member(b.workspace_id, auth.uid())
    )
  );

-- Users with edit access can create dependencies
CREATE POLICY "Users can create dependencies for editable items"
  ON item_dependencies FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM board_items bi
      JOIN boards b ON b.id = bi.board_id
      WHERE bi.id = source_item_id
      AND can_edit_board_items(b.id, auth.uid())
    )
    AND created_by = auth.uid()
  );

-- Users with edit access can delete dependencies
CREATE POLICY "Users can delete dependencies for editable items"
  ON item_dependencies FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM board_items bi
      JOIN boards b ON b.id = bi.board_id
      WHERE bi.id = item_dependencies.source_item_id
      AND can_edit_board_items(b.id, auth.uid())
    )
  );





