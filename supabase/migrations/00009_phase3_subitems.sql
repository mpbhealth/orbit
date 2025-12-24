-- Phase 3.1: Subitems/Subtasks
-- Enables hierarchical task breakdown with parent-child relationships

-- ============================================================================
-- SCHEMA CHANGES
-- ============================================================================

-- Add parent_id to board_items for hierarchical structure
ALTER TABLE board_items ADD COLUMN parent_id UUID REFERENCES board_items(id) ON DELETE CASCADE;

-- Add start_date for timeline/gantt views (needed for subitems and dependencies)
ALTER TABLE board_items ADD COLUMN start_date DATE;

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_board_items_parent ON board_items(parent_id);
CREATE INDEX idx_board_items_parent_position ON board_items(parent_id, position);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Get all subitems for a parent item
 */
CREATE OR REPLACE FUNCTION get_subitems(p_item_id UUID)
RETURNS SETOF board_items AS $$
  SELECT * FROM board_items
  WHERE parent_id = p_item_id
  ORDER BY position ASC;
$$ LANGUAGE sql STABLE;

/**
 * Get subitem count for an item
 */
CREATE OR REPLACE FUNCTION get_subitem_count(p_item_id UUID)
RETURNS INTEGER AS $$
  SELECT COUNT(*)::INTEGER FROM board_items WHERE parent_id = p_item_id;
$$ LANGUAGE sql STABLE;

/**
 * Get completed subitem count for an item (based on status column with 'done' option)
 */
CREATE OR REPLACE FUNCTION get_completed_subitem_count(p_item_id UUID)
RETURNS INTEGER AS $$
DECLARE
  v_board_id UUID;
  v_status_column_id UUID;
BEGIN
  -- Get board_id from parent item
  SELECT board_id INTO v_board_id FROM board_items WHERE id = p_item_id;
  
  -- Find status column
  SELECT id INTO v_status_column_id 
  FROM board_columns 
  WHERE board_id = v_board_id AND key = 'status';
  
  IF v_status_column_id IS NULL THEN
    RETURN 0;
  END IF;
  
  -- Count subitems with status = 'done'
  RETURN (
    SELECT COUNT(*)::INTEGER 
    FROM board_items bi
    LEFT JOIN item_cells ic ON ic.item_id = bi.id AND ic.column_id = v_status_column_id
    WHERE bi.parent_id = p_item_id
    AND (ic.value->>'optionId' = 'done')
  );
END;
$$ LANGUAGE plpgsql STABLE;

/**
 * Check if an item has subitems
 */
CREATE OR REPLACE FUNCTION has_subitems(p_item_id UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (SELECT 1 FROM board_items WHERE parent_id = p_item_id);
$$ LANGUAGE sql STABLE;

/**
 * Prevent circular parent references
 */
CREATE OR REPLACE FUNCTION check_parent_not_circular()
RETURNS TRIGGER AS $$
DECLARE
  v_current_id UUID;
  v_depth INTEGER := 0;
  v_max_depth INTEGER := 10; -- Maximum nesting depth
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Ensure parent is in the same board
  IF NOT EXISTS (
    SELECT 1 FROM board_items 
    WHERE id = NEW.parent_id AND board_id = NEW.board_id
  ) THEN
    RAISE EXCEPTION 'Parent item must be in the same board';
  END IF;
  
  -- Ensure parent is not a subitem itself (only 1 level of nesting allowed)
  IF EXISTS (
    SELECT 1 FROM board_items 
    WHERE id = NEW.parent_id AND parent_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Cannot create subitems of subitems (max 1 level of nesting)';
  END IF;
  
  -- Ensure we're not setting an item as its own parent
  IF NEW.parent_id = NEW.id THEN
    RAISE EXCEPTION 'Item cannot be its own parent';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER check_board_items_parent
  BEFORE INSERT OR UPDATE OF parent_id ON board_items
  FOR EACH ROW EXECUTE FUNCTION check_parent_not_circular();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Subitems inherit RLS from parent items (already covered by existing policies)
-- No additional policies needed since parent_id references board_items





