-- Phase 3.3: Time Tracking
-- Log work hours on tasks for billing, reporting, and capacity planning

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE time_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES board_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  description TEXT,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  is_running BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Add estimated time to board_items
ALTER TABLE board_items ADD COLUMN estimated_minutes INTEGER CHECK (estimated_minutes >= 0);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_time_entries_item ON time_entries(item_id);
CREATE INDEX idx_time_entries_user ON time_entries(user_id);
CREATE INDEX idx_time_entries_started ON time_entries(started_at DESC);
CREATE INDEX idx_time_entries_running ON time_entries(user_id, is_running) WHERE is_running = true;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update updated_at on time_entries
CREATE TRIGGER update_time_entries_updated_at
  BEFORE UPDATE ON time_entries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Get total time logged for an item in minutes
 */
CREATE OR REPLACE FUNCTION get_item_total_time(p_item_id UUID)
RETURNS INTEGER AS $$
  SELECT COALESCE(SUM(duration_minutes), 0)::INTEGER 
  FROM time_entries 
  WHERE item_id = p_item_id;
$$ LANGUAGE sql STABLE;

/**
 * Get total time logged for an item by a specific user in minutes
 */
CREATE OR REPLACE FUNCTION get_item_user_time(p_item_id UUID, p_user_id UUID)
RETURNS INTEGER AS $$
  SELECT COALESCE(SUM(duration_minutes), 0)::INTEGER 
  FROM time_entries 
  WHERE item_id = p_item_id AND user_id = p_user_id;
$$ LANGUAGE sql STABLE;

/**
 * Get time logged by a user in a date range (for workload views)
 */
CREATE OR REPLACE FUNCTION get_user_time_in_range(
  p_user_id UUID, 
  p_start_date DATE, 
  p_end_date DATE
)
RETURNS INTEGER AS $$
  SELECT COALESCE(SUM(duration_minutes), 0)::INTEGER 
  FROM time_entries 
  WHERE user_id = p_user_id 
  AND DATE(started_at) >= p_start_date 
  AND DATE(started_at) <= p_end_date;
$$ LANGUAGE sql STABLE;

/**
 * Get time logged for a board in a date range
 */
CREATE OR REPLACE FUNCTION get_board_time_in_range(
  p_board_id UUID, 
  p_start_date DATE, 
  p_end_date DATE
)
RETURNS INTEGER AS $$
  SELECT COALESCE(SUM(te.duration_minutes), 0)::INTEGER 
  FROM time_entries te
  JOIN board_items bi ON bi.id = te.item_id
  WHERE bi.board_id = p_board_id
  AND DATE(te.started_at) >= p_start_date 
  AND DATE(te.started_at) <= p_end_date;
$$ LANGUAGE sql STABLE;

/**
 * Get running timer for a user (if any)
 */
CREATE OR REPLACE FUNCTION get_running_timer(p_user_id UUID)
RETURNS time_entries AS $$
  SELECT * FROM time_entries 
  WHERE user_id = p_user_id AND is_running = true
  LIMIT 1;
$$ LANGUAGE sql STABLE;

/**
 * Stop any running timer for a user
 */
CREATE OR REPLACE FUNCTION stop_running_timer(p_user_id UUID)
RETURNS void AS $$
DECLARE
  v_running_entry time_entries;
  v_elapsed_minutes INTEGER;
BEGIN
  SELECT * INTO v_running_entry 
  FROM time_entries 
  WHERE user_id = p_user_id AND is_running = true;
  
  IF FOUND THEN
    v_elapsed_minutes := GREATEST(1, EXTRACT(EPOCH FROM (NOW() - v_running_entry.started_at)) / 60)::INTEGER;
    
    UPDATE time_entries 
    SET 
      is_running = false,
      ended_at = NOW(),
      duration_minutes = v_elapsed_minutes
    WHERE id = v_running_entry.id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Get remaining time for an item (estimated - logged)
 */
CREATE OR REPLACE FUNCTION get_item_remaining_time(p_item_id UUID)
RETURNS INTEGER AS $$
DECLARE
  v_estimated INTEGER;
  v_logged INTEGER;
BEGIN
  SELECT estimated_minutes INTO v_estimated FROM board_items WHERE id = p_item_id;
  
  IF v_estimated IS NULL THEN
    RETURN NULL;
  END IF;
  
  SELECT get_item_total_time(p_item_id) INTO v_logged;
  
  RETURN GREATEST(0, v_estimated - v_logged);
END;
$$ LANGUAGE plpgsql STABLE;

/**
 * Get time tracking progress as percentage
 */
CREATE OR REPLACE FUNCTION get_item_time_progress(p_item_id UUID)
RETURNS NUMERIC AS $$
DECLARE
  v_estimated INTEGER;
  v_logged INTEGER;
BEGIN
  SELECT estimated_minutes INTO v_estimated FROM board_items WHERE id = p_item_id;
  
  IF v_estimated IS NULL OR v_estimated = 0 THEN
    RETURN NULL;
  END IF;
  
  SELECT get_item_total_time(p_item_id) INTO v_logged;
  
  RETURN ROUND((v_logged::NUMERIC / v_estimated::NUMERIC) * 100, 1);
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;

-- Users can view time entries for items they can access
CREATE POLICY "Users can view time entries for accessible items"
  ON time_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM board_items bi
      JOIN boards b ON b.id = bi.board_id
      WHERE bi.id = time_entries.item_id
      AND is_workspace_member(b.workspace_id, auth.uid())
    )
  );

-- Users can create their own time entries for items they can edit
CREATE POLICY "Users can create their own time entries"
  ON time_entries FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM board_items bi
      JOIN boards b ON b.id = bi.board_id
      WHERE bi.id = item_id
      AND can_edit_board_items(b.id, auth.uid())
    )
  );

-- Users can update their own time entries
CREATE POLICY "Users can update their own time entries"
  ON time_entries FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Users can delete their own time entries
CREATE POLICY "Users can delete their own time entries"
  ON time_entries FOR DELETE
  USING (user_id = auth.uid());





