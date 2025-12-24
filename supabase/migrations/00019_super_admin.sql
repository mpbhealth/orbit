-- =============================================================================
-- MPB Orbit - Super Admin Support
-- Migration: 00019_super_admin.sql
-- =============================================================================
-- Adds super admin capability for users who can manage everything across
-- all workspaces regardless of membership
-- =============================================================================

-- ============================================================================
-- ADD SUPER ADMIN COLUMN TO PROFILES
-- ============================================================================

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT false NOT NULL;

-- Create index for quick super admin lookups
CREATE INDEX IF NOT EXISTS idx_profiles_super_admin ON profiles(is_super_admin) WHERE is_super_admin = true;

-- ============================================================================
-- HELPER FUNCTION: Check if user is super admin
-- ============================================================================

CREATE OR REPLACE FUNCTION is_super_admin(uid UUID)
RETURNS BOOLEAN AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM profiles WHERE id = uid),
    false
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================================================
-- UPDATE PERMISSION FUNCTIONS TO RESPECT SUPER ADMIN
-- ============================================================================

/**
 * Updated: Check if a user is a member of a workspace
 * Super admins are considered members of all workspaces
 */
CREATE OR REPLACE FUNCTION is_workspace_member(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT 
    is_super_admin(uid) OR
    EXISTS (
      SELECT 1 FROM workspace_memberships
      WHERE workspace_id = ws_id 
        AND user_id = uid 
        AND status = 'active'
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Updated: Get a user's role in a workspace
 * Super admins always have 'owner' level access
 */
CREATE OR REPLACE FUNCTION workspace_role(ws_id UUID, uid UUID)
RETURNS TEXT AS $$
  SELECT 
    CASE 
      WHEN is_super_admin(uid) THEN 'owner'
      ELSE (
        SELECT role::TEXT FROM workspace_memberships
        WHERE workspace_id = ws_id 
          AND user_id = uid 
          AND status = 'active'
      )
    END;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Updated: Check if a user can manage a workspace (owner or admin)
 * Super admins can always manage any workspace
 */
CREATE OR REPLACE FUNCTION can_manage_workspace(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT 
    is_super_admin(uid) OR
    EXISTS (
      SELECT 1 FROM workspace_memberships
      WHERE workspace_id = ws_id 
        AND user_id = uid 
        AND status = 'active' 
        AND role IN ('owner', 'admin')
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Updated: Check if a user is the owner of a workspace
 * Super admins have owner-equivalent access
 */
CREATE OR REPLACE FUNCTION is_workspace_owner(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT 
    is_super_admin(uid) OR
    EXISTS (
      SELECT 1 FROM workspace_memberships
      WHERE workspace_id = ws_id 
        AND user_id = uid 
        AND status = 'active' 
        AND role = 'owner'
    );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Updated: Check if user can edit items in a board
 * Super admins can edit everything
 */
CREATE OR REPLACE FUNCTION can_edit_board_items(b_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  b_role TEXT;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  -- Get workspace_id from board
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  
  IF ws_id IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check workspace role
  SELECT role::TEXT INTO ws_role 
  FROM workspace_memberships 
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';
  
  -- Owner, admin, or member can edit
  IF ws_role IN ('owner', 'admin', 'member') THEN
    RETURN TRUE;
  END IF;
  
  -- Check board-level role
  SELECT role::TEXT INTO b_role 
  FROM board_memberships 
  WHERE board_id = b_id AND user_id = uid;
  
  RETURN b_role IN ('admin', 'member');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

/**
 * Updated: Check if a user can edit a specific board
 * Super admins can always edit
 */
CREATE OR REPLACE FUNCTION can_edit_board(b_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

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
 * Updated: Check if a user can comment on a specific board
 * Super admins can always comment
 */
CREATE OR REPLACE FUNCTION can_comment_board(b_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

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
 * Updated: Check if a user can view a specific column
 * Super admins can always view
 */
CREATE OR REPLACE FUNCTION can_view_column(col_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  b_id UUID;
  ws_id UUID;
  user_role TEXT;
  restriction RECORD;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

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
 * Updated: Check if a user can edit a specific column
 * Super admins can always edit
 */
CREATE OR REPLACE FUNCTION can_edit_column(col_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  b_id UUID;
  ws_id UUID;
  user_role TEXT;
  restriction RECORD;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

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

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON COLUMN profiles.is_super_admin IS 'When true, user has full access to all workspaces and can manage everything';
COMMENT ON FUNCTION is_super_admin(UUID) IS 'Check if a user has super admin privileges';

