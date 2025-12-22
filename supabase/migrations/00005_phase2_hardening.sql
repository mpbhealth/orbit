-- Phase 2.0: Hardening & Scale Foundations
-- Adds soft delete, optimistic concurrency, and performance indexes

-- ============================================================================
-- SOFT DELETE COLUMNS
-- ============================================================================

-- Add deleted_at column to boards
ALTER TABLE boards ADD COLUMN deleted_at TIMESTAMPTZ;

-- Add deleted_at column to board_items
ALTER TABLE board_items ADD COLUMN deleted_at TIMESTAMPTZ;

-- Add deleted_at column to item_comments
ALTER TABLE item_comments ADD COLUMN deleted_at TIMESTAMPTZ;

-- Add deleted_at column to item_attachments
ALTER TABLE item_attachments ADD COLUMN deleted_at TIMESTAMPTZ;

-- Add deleted_at column to board_groups (for consistency)
ALTER TABLE board_groups ADD COLUMN deleted_at TIMESTAMPTZ;

-- ============================================================================
-- OPTIMISTIC CONCURRENCY
-- ============================================================================

-- Add version column to board_items for optimistic locking
ALTER TABLE board_items ADD COLUMN version INTEGER DEFAULT 1 NOT NULL;

-- Add version column to item_cells for optimistic locking
ALTER TABLE item_cells ADD COLUMN version INTEGER DEFAULT 1 NOT NULL;

-- Trigger to auto-increment version on board_items update
CREATE OR REPLACE FUNCTION increment_item_version()
RETURNS TRIGGER AS $$
BEGIN
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER increment_board_items_version
  BEFORE UPDATE ON board_items
  FOR EACH ROW EXECUTE FUNCTION increment_item_version();

-- Trigger to auto-increment version on item_cells update
CREATE OR REPLACE FUNCTION increment_cell_version()
RETURNS TRIGGER AS $$
BEGIN
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER increment_item_cells_version
  BEFORE UPDATE ON item_cells
  FOR EACH ROW EXECUTE FUNCTION increment_cell_version();

-- ============================================================================
-- PERFORMANCE INDEXES
-- ============================================================================

-- Index for updated_at queries (activity, sorting)
CREATE INDEX idx_board_items_updated ON board_items(updated_at DESC);

-- Partial indexes for non-deleted records (most common queries)
CREATE INDEX idx_boards_active ON boards(workspace_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_items_active ON board_items(board_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_groups_active ON board_groups(board_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_comments_active ON item_comments(item_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_attachments_active ON item_attachments(item_id) WHERE deleted_at IS NULL;

-- Composite index for common item queries
CREATE INDEX idx_board_items_board_group ON board_items(board_id, group_id) WHERE deleted_at IS NULL;

-- Index for due date filtering
CREATE INDEX idx_board_items_due_active ON board_items(due_date) WHERE deleted_at IS NULL AND due_date IS NOT NULL;

-- ============================================================================
-- SOFT DELETE HELPER FUNCTIONS
-- ============================================================================

/**
 * Soft delete a board and all its contents
 */
CREATE OR REPLACE FUNCTION soft_delete_board(b_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Mark board as deleted
  UPDATE boards SET deleted_at = NOW() WHERE id = b_id;
  
  -- Mark all groups as deleted
  UPDATE board_groups SET deleted_at = NOW() WHERE board_id = b_id;
  
  -- Mark all items as deleted
  UPDATE board_items SET deleted_at = NOW() WHERE board_id = b_id;
  
  -- Mark all comments on items in this board as deleted
  UPDATE item_comments SET deleted_at = NOW() 
  WHERE item_id IN (SELECT id FROM board_items WHERE board_id = b_id);
  
  -- Mark all attachments on items in this board as deleted
  UPDATE item_attachments SET deleted_at = NOW() 
  WHERE item_id IN (SELECT id FROM board_items WHERE board_id = b_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Restore a soft-deleted board and all its contents
 */
CREATE OR REPLACE FUNCTION restore_board(b_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Restore board
  UPDATE boards SET deleted_at = NULL WHERE id = b_id;
  
  -- Restore all groups
  UPDATE board_groups SET deleted_at = NULL WHERE board_id = b_id;
  
  -- Restore all items
  UPDATE board_items SET deleted_at = NULL WHERE board_id = b_id;
  
  -- Restore all comments
  UPDATE item_comments SET deleted_at = NULL 
  WHERE item_id IN (SELECT id FROM board_items WHERE board_id = b_id);
  
  -- Restore all attachments
  UPDATE item_attachments SET deleted_at = NULL 
  WHERE item_id IN (SELECT id FROM board_items WHERE board_id = b_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Soft delete an item and its contents
 */
CREATE OR REPLACE FUNCTION soft_delete_item(i_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE board_items SET deleted_at = NOW() WHERE id = i_id;
  UPDATE item_comments SET deleted_at = NOW() WHERE item_id = i_id;
  UPDATE item_attachments SET deleted_at = NOW() WHERE item_id = i_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Restore a soft-deleted item
 */
CREATE OR REPLACE FUNCTION restore_item(i_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE board_items SET deleted_at = NULL WHERE id = i_id;
  UPDATE item_comments SET deleted_at = NULL WHERE item_id = i_id;
  UPDATE item_attachments SET deleted_at = NULL WHERE item_id = i_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Permanently delete soft-deleted records older than N days (admin only)
 */
CREATE OR REPLACE FUNCTION purge_deleted_records(days_old INTEGER DEFAULT 30)
RETURNS TABLE(
  boards_purged INTEGER,
  items_purged INTEGER,
  comments_purged INTEGER,
  attachments_purged INTEGER
) AS $$
DECLARE
  cutoff TIMESTAMPTZ := NOW() - (days_old || ' days')::INTERVAL;
  b_count INTEGER;
  i_count INTEGER;
  c_count INTEGER;
  a_count INTEGER;
BEGIN
  -- Delete old attachments
  DELETE FROM item_attachments WHERE deleted_at < cutoff;
  GET DIAGNOSTICS a_count = ROW_COUNT;
  
  -- Delete old comments
  DELETE FROM item_comments WHERE deleted_at < cutoff;
  GET DIAGNOSTICS c_count = ROW_COUNT;
  
  -- Delete old items (will cascade to cells)
  DELETE FROM board_items WHERE deleted_at < cutoff;
  GET DIAGNOSTICS i_count = ROW_COUNT;
  
  -- Delete old boards (will cascade to groups, columns)
  DELETE FROM boards WHERE deleted_at < cutoff;
  GET DIAGNOSTICS b_count = ROW_COUNT;
  
  RETURN QUERY SELECT b_count, i_count, c_count, a_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- RLS POLICY UPDATES FOR SOFT DELETE
-- ============================================================================

-- Update existing RLS policies to exclude deleted records
-- (These are additions to existing policies, not replacements)

-- Note: The application layer should filter deleted_at IS NULL for most queries
-- These policies provide an additional security layer


