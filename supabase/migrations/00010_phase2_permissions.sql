-- Phase 2.5: Permissions Expansion
-- Board-level permission overrides and column-level restrictions

-- ============================================================================
-- ALTER EXISTING TABLES
-- ============================================================================

-- Add permission override columns to board_memberships
ALTER TABLE board_memberships ADD COLUMN IF NOT EXISTS can_edit BOOLEAN DEFAULT true;
ALTER TABLE board_memberships ADD COLUMN IF NOT EXISTS can_comment BOOLEAN DEFAULT true;
ALTER TABLE board_memberships ADD COLUMN IF NOT EXISTS can_view BOOLEAN DEFAULT true;

-- ============================================================================
-- NEW TABLES
-- ============================================================================

-- Column-level restrictions
CREATE TABLE IF NOT EXISTS column_restrictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  column_id UUID NOT NULL REFERENCES board_columns(id) ON DELETE CASCADE,
  role board_role NOT NULL,
  can_view BOOLEAN DEFAULT true,
  can_edit BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Unique constraint for column + role combination
CREATE UNIQUE INDEX IF NOT EXISTS idx_column_restrictions_unique ON column_restrictions(column_id, role);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_column_restrictions_column ON column_restrictions(column_id);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE column_restrictions ENABLE ROW LEVEL SECURITY;

-- Workspace members can view column restrictions
CREATE POLICY "Workspace members can view column restrictions"
  ON column_restrictions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM board_columns bc
      JOIN boards b ON b.id = bc.board_id
      WHERE bc.id = column_restrictions.column_id
      AND is_workspace_member(b.workspace_id, auth.uid())
    )
  );

-- Admins can manage column restrictions
CREATE POLICY "Admins can manage column restrictions"
  ON column_restrictions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM board_columns bc
      JOIN boards b ON b.id = bc.board_id
      WHERE bc.id = column_restrictions.column_id
      AND can_manage_workspace(b.workspace_id, auth.uid())
    )
  );

-- ============================================================================
-- ENHANCED PERMISSION FUNCTIONS
-- ============================================================================

/**
 * Check if a user can edit a specific board
 */
CREATE OR REPLACE FUNCTION can_edit_board(b_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  -- Get workspace ID
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get workspace role
  SELECT role::TEXT INTO ws_role FROM workspace_memberships 
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';
  
  -- Owners and admins always can edit
  IF ws_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;
  
  -- Check board-level override
  SELECT * INTO bm FROM board_memberships WHERE board_id = b_id AND user_id = uid;
  IF bm IS NOT NULL THEN
    RETURN bm.can_edit;
  END IF;
  
  -- Default: workspace members can edit
  RETURN ws_role = 'member';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

/**
 * Check if a user can comment on a specific board
 */
CREATE OR REPLACE FUNCTION can_comment_board(b_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  -- Get workspace ID
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get workspace role
  SELECT role::TEXT INTO ws_role FROM workspace_memberships 
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';
  
  -- Owners and admins always can comment
  IF ws_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;
  
  -- Check board-level override
  SELECT * INTO bm FROM board_memberships WHERE board_id = b_id AND user_id = uid;
  IF bm IS NOT NULL THEN
    RETURN bm.can_comment;
  END IF;
  
  -- Default: members and viewers can comment
  RETURN ws_role IN ('member', 'viewer');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

/**
 * Check if a user can view a specific column
 */
CREATE OR REPLACE FUNCTION can_view_column(col_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  b_id UUID;
  ws_id UUID;
  user_role TEXT;
  restriction RECORD;
BEGIN
  -- Get board ID from column
  SELECT board_id INTO b_id FROM board_columns WHERE id = col_id;
  IF b_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get workspace ID
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get user's role (workspace or board level)
  SELECT COALESCE(bm.role::TEXT, wm.role::TEXT) INTO user_role
  FROM workspace_memberships wm
  LEFT JOIN board_memberships bm ON bm.board_id = b_id AND bm.user_id = uid
  WHERE wm.workspace_id = ws_id AND wm.user_id = uid AND wm.status = 'active';
  
  IF user_role IS NULL THEN RETURN FALSE; END IF;
  
  -- Owners and admins always can view
  IF user_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;
  
  -- Check column restriction
  SELECT * INTO restriction FROM column_restrictions 
  WHERE column_id = col_id AND role = user_role::board_role;
  
  IF restriction IS NOT NULL THEN
    RETURN restriction.can_view;
  END IF;
  
  -- Default: all roles can view
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

/**
 * Check if a user can edit a specific column
 */
CREATE OR REPLACE FUNCTION can_edit_column(col_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  b_id UUID;
  ws_id UUID;
  user_role TEXT;
  restriction RECORD;
BEGIN
  -- Get board ID from column
  SELECT board_id INTO b_id FROM board_columns WHERE id = col_id;
  IF b_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get workspace ID
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Check if user can edit the board first
  IF NOT can_edit_board(b_id, uid) THEN RETURN FALSE; END IF;
  
  -- Get user's role
  SELECT COALESCE(bm.role::TEXT, wm.role::TEXT) INTO user_role
  FROM workspace_memberships wm
  LEFT JOIN board_memberships bm ON bm.board_id = b_id AND bm.user_id = uid
  WHERE wm.workspace_id = ws_id AND wm.user_id = uid AND wm.status = 'active';
  
  IF user_role IS NULL THEN RETURN FALSE; END IF;
  
  -- Owners and admins always can edit
  IF user_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;
  
  -- Check column restriction
  SELECT * INTO restriction FROM column_restrictions 
  WHERE column_id = col_id AND role = user_role::board_role;
  
  IF restriction IS NOT NULL THEN
    RETURN restriction.can_edit;
  END IF;
  
  -- Default: members can edit
  RETURN user_role = 'member';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;


