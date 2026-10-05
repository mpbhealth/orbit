-- Phase 2.1: Filters, Sorts, and Saved Views
-- Adds board views with filter/sort/column configuration

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE view_visibility AS ENUM ('private', 'shared');

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE board_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  visibility view_visibility NOT NULL DEFAULT 'private',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- config structure:
  -- {
  --   "filters": [{ "operator": "AND", "conditions": [{ "columnId": "...", "operator": "equals", "value": "..." }] }],
  --   "sorts": [{ "columnId": "...", "direction": "asc" | "desc" }],
  --   "hiddenColumns": ["column-id-1", "column-id-2"],
  --   "columnOrder": ["column-id-1", "column-id-2", "column-id-3"]
  -- }
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_board_views_board ON board_views(board_id);
CREATE INDEX idx_board_views_owner ON board_views(owner_id);
CREATE INDEX idx_board_views_shared ON board_views(board_id, visibility) WHERE visibility = 'shared';

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update updated_at on board_views
CREATE TRIGGER update_board_views_updated_at
  BEFORE UPDATE ON board_views
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE board_views ENABLE ROW LEVEL SECURITY;

-- Users can view their own private views
CREATE POLICY "Users can view own private views"
  ON board_views FOR SELECT
  USING (
    owner_id = auth.uid()
    OR (
      visibility = 'shared' 
      AND is_workspace_member(get_workspace_from_board(board_id), auth.uid())
    )
  );

-- Users can create views for boards they can access
CREATE POLICY "Users can create views"
  ON board_views FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND is_workspace_member(get_workspace_from_board(board_id), auth.uid())
  );

-- Only owner can update their views
CREATE POLICY "Owners can update own views"
  ON board_views FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Only owner can delete their views
CREATE POLICY "Owners can delete own views"
  ON board_views FOR DELETE
  USING (owner_id = auth.uid());


