-- MPB Orbit - Row Level Security Policies
-- All tables must have RLS enabled and appropriate policies

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE board_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_cells ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PROFILES POLICIES
-- ============================================================================

-- Anyone can read any profile (for displaying names/avatars)
CREATE POLICY "Profiles are viewable by everyone"
  ON profiles FOR SELECT
  USING (true);

-- Users can only update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Profiles are created via trigger, but allow insert for edge cases
CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- ============================================================================
-- WORKSPACES POLICIES
-- ============================================================================

-- Only workspace members can view workspaces
CREATE POLICY "Workspace members can view workspace"
  ON workspaces FOR SELECT
  USING (is_workspace_member(id, auth.uid()));

-- Any authenticated user can create a workspace
CREATE POLICY "Authenticated users can create workspaces"
  ON workspaces FOR INSERT
  WITH CHECK (auth.uid() = created_by);

-- Only owners can update workspace
CREATE POLICY "Workspace owners can update workspace"
  ON workspaces FOR UPDATE
  USING (is_workspace_owner(id, auth.uid()))
  WITH CHECK (is_workspace_owner(id, auth.uid()));

-- Only owners can delete workspace
CREATE POLICY "Workspace owners can delete workspace"
  ON workspaces FOR DELETE
  USING (is_workspace_owner(id, auth.uid()));

-- ============================================================================
-- WORKSPACE MEMBERSHIPS POLICIES
-- ============================================================================

-- Workspace members can view all memberships in their workspace
CREATE POLICY "Workspace members can view memberships"
  ON workspace_memberships FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

-- Owner/admin can insert new memberships
CREATE POLICY "Workspace admins can add members"
  ON workspace_memberships FOR INSERT
  WITH CHECK (can_manage_workspace(workspace_id, auth.uid()));

-- Owner/admin can update memberships (but not their own role to owner)
CREATE POLICY "Workspace admins can update memberships"
  ON workspace_memberships FOR UPDATE
  USING (can_manage_workspace(workspace_id, auth.uid()))
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid())
    -- Prevent non-owners from promoting to owner
    AND (
      role != 'owner' 
      OR is_workspace_owner(workspace_id, auth.uid())
    )
  );

-- Owner/admin can remove memberships (owner can remove anyone, admin can't remove owner)
CREATE POLICY "Workspace admins can remove members"
  ON workspace_memberships FOR DELETE
  USING (
    can_manage_workspace(workspace_id, auth.uid())
    AND (
      -- Owners can remove anyone
      is_workspace_owner(workspace_id, auth.uid())
      -- Admins can't remove owners
      OR workspace_role(workspace_id, user_id) != 'owner'
    )
  );

-- Users can leave a workspace (delete their own membership, except owners)
CREATE POLICY "Users can leave workspace"
  ON workspace_memberships FOR DELETE
  USING (
    auth.uid() = user_id 
    AND role != 'owner' -- Owners must transfer ownership first
  );

-- ============================================================================
-- BOARDS POLICIES
-- ============================================================================

-- Workspace members can view boards
CREATE POLICY "Workspace members can view boards"
  ON boards FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

-- Workspace owner/admin/member can create boards
CREATE POLICY "Workspace members can create boards"
  ON boards FOR INSERT
  WITH CHECK (
    is_workspace_member(workspace_id, auth.uid())
    AND workspace_role(workspace_id, auth.uid()) IN ('owner', 'admin', 'member')
    AND auth.uid() = created_by
  );

-- Owner/admin can update any board, creator can update own board
CREATE POLICY "Authorized users can update boards"
  ON boards FOR UPDATE
  USING (
    can_manage_workspace(workspace_id, auth.uid())
    OR created_by = auth.uid()
  )
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid())
    OR created_by = auth.uid()
  );

-- Only owner/admin can delete boards
CREATE POLICY "Workspace admins can delete boards"
  ON boards FOR DELETE
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- ============================================================================
-- BOARD MEMBERSHIPS POLICIES
-- ============================================================================

-- Workspace members can view board memberships
CREATE POLICY "View board memberships"
  ON board_memberships FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_board(board_id), auth.uid())
  );

-- Workspace admin or board creator can manage board memberships
CREATE POLICY "Manage board memberships"
  ON board_memberships FOR ALL
  USING (
    can_manage_workspace(get_workspace_from_board(board_id), auth.uid())
    OR EXISTS (
      SELECT 1 FROM boards 
      WHERE id = board_id AND created_by = auth.uid()
    )
  );

-- ============================================================================
-- BOARD GROUPS POLICIES
-- ============================================================================

-- Workspace members can view groups
CREATE POLICY "View board groups"
  ON board_groups FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_board(board_id), auth.uid())
  );

-- Owner/admin can create groups
CREATE POLICY "Create board groups"
  ON board_groups FOR INSERT
  WITH CHECK (
    can_manage_workspace(get_workspace_from_board(board_id), auth.uid())
  );

-- Owner/admin can update groups
CREATE POLICY "Update board groups"
  ON board_groups FOR UPDATE
  USING (can_manage_workspace(get_workspace_from_board(board_id), auth.uid()))
  WITH CHECK (can_manage_workspace(get_workspace_from_board(board_id), auth.uid()));

-- Owner/admin can delete groups
CREATE POLICY "Delete board groups"
  ON board_groups FOR DELETE
  USING (can_manage_workspace(get_workspace_from_board(board_id), auth.uid()));

-- ============================================================================
-- BOARD COLUMNS POLICIES
-- ============================================================================

-- Workspace members can view columns
CREATE POLICY "View board columns"
  ON board_columns FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_board(board_id), auth.uid())
  );

-- Owner/admin can create columns
CREATE POLICY "Create board columns"
  ON board_columns FOR INSERT
  WITH CHECK (
    can_manage_workspace(get_workspace_from_board(board_id), auth.uid())
  );

-- Owner/admin can update columns
CREATE POLICY "Update board columns"
  ON board_columns FOR UPDATE
  USING (can_manage_workspace(get_workspace_from_board(board_id), auth.uid()))
  WITH CHECK (can_manage_workspace(get_workspace_from_board(board_id), auth.uid()));

-- Owner/admin can delete columns
CREATE POLICY "Delete board columns"
  ON board_columns FOR DELETE
  USING (can_manage_workspace(get_workspace_from_board(board_id), auth.uid()));

-- ============================================================================
-- BOARD ITEMS POLICIES
-- ============================================================================

-- Workspace members can view items
CREATE POLICY "View board items"
  ON board_items FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_board(board_id), auth.uid())
  );

-- Members can create items
CREATE POLICY "Create board items"
  ON board_items FOR INSERT
  WITH CHECK (
    can_edit_board_items(board_id, auth.uid())
    AND auth.uid() = created_by
  );

-- Members can update items
CREATE POLICY "Update board items"
  ON board_items FOR UPDATE
  USING (can_edit_board_items(board_id, auth.uid()))
  WITH CHECK (can_edit_board_items(board_id, auth.uid()));

-- Members can delete items
CREATE POLICY "Delete board items"
  ON board_items FOR DELETE
  USING (can_edit_board_items(board_id, auth.uid()));

-- ============================================================================
-- ITEM CELLS POLICIES
-- ============================================================================

-- Workspace members can view cells
CREATE POLICY "View item cells"
  ON item_cells FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_item(item_id), auth.uid())
  );

-- Members can create/update cells
CREATE POLICY "Create item cells"
  ON item_cells FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM board_items bi
      WHERE bi.id = item_id
      AND can_edit_board_items(bi.board_id, auth.uid())
    )
    AND auth.uid() = updated_by
  );

CREATE POLICY "Update item cells"
  ON item_cells FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM board_items bi
      WHERE bi.id = item_id
      AND can_edit_board_items(bi.board_id, auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM board_items bi
      WHERE bi.id = item_id
      AND can_edit_board_items(bi.board_id, auth.uid())
    )
    AND auth.uid() = updated_by
  );

-- Members can delete cells
CREATE POLICY "Delete item cells"
  ON item_cells FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM board_items bi
      WHERE bi.id = item_id
      AND can_edit_board_items(bi.board_id, auth.uid())
    )
  );

-- ============================================================================
-- ITEM COMMENTS POLICIES
-- ============================================================================

-- Workspace members can view comments
CREATE POLICY "View item comments"
  ON item_comments FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_item(item_id), auth.uid())
  );

-- Members can create comments
CREATE POLICY "Create item comments"
  ON item_comments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM board_items bi
      WHERE bi.id = item_id
      AND can_edit_board_items(bi.board_id, auth.uid())
    )
    AND auth.uid() = user_id
  );

-- Users can update their own comments
CREATE POLICY "Update own comments"
  ON item_comments FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own comments, admins can delete any
CREATE POLICY "Delete comments"
  ON item_comments FOR DELETE
  USING (
    auth.uid() = user_id
    OR can_manage_workspace(get_workspace_from_item(item_id), auth.uid())
  );

-- ============================================================================
-- ITEM ATTACHMENTS POLICIES
-- ============================================================================

-- Workspace members can view attachments
CREATE POLICY "View item attachments"
  ON item_attachments FOR SELECT
  USING (
    is_workspace_member(get_workspace_from_item(item_id), auth.uid())
  );

-- Members can create attachments
CREATE POLICY "Create item attachments"
  ON item_attachments FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM board_items bi
      WHERE bi.id = item_id
      AND can_edit_board_items(bi.board_id, auth.uid())
    )
    AND auth.uid() = created_by
  );

-- Users can delete their own attachments, admins can delete any
CREATE POLICY "Delete attachments"
  ON item_attachments FOR DELETE
  USING (
    auth.uid() = created_by
    OR can_manage_workspace(get_workspace_from_item(item_id), auth.uid())
  );

-- ============================================================================
-- NOTIFICATIONS POLICIES
-- ============================================================================

-- Users can only view their own notifications
CREATE POLICY "View own notifications"
  ON notifications FOR SELECT
  USING (auth.uid() = user_id);

-- System/server inserts notifications (via service role)
-- Users cannot insert notifications directly
CREATE POLICY "Insert notifications"
  ON notifications FOR INSERT
  WITH CHECK (false); -- Only service role can insert

-- Users can update (mark as read) their own notifications
CREATE POLICY "Update own notifications"
  ON notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own notifications
CREATE POLICY "Delete own notifications"
  ON notifications FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================================================
-- ACTIVITY LOG POLICIES
-- ============================================================================

-- Workspace members can view activity logs
CREATE POLICY "View activity logs"
  ON activity_log FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

-- Activity logs are insert-only via service role
CREATE POLICY "Insert activity logs"
  ON activity_log FOR INSERT
  WITH CHECK (false); -- Only service role can insert

-- Activity logs cannot be updated
CREATE POLICY "No update activity logs"
  ON activity_log FOR UPDATE
  USING (false);

-- Activity logs cannot be deleted
CREATE POLICY "No delete activity logs"
  ON activity_log FOR DELETE
  USING (false);

-- ============================================================================
-- STORAGE POLICIES (for 'attachments' bucket)
-- ============================================================================

-- Note: These need to be created via Supabase Dashboard or separate migration
-- Path structure: {workspace_id}/{board_id}/{item_id}/{filename}

-- Storage policies will be configured as:
-- SELECT: workspace members can read
-- INSERT: workspace members can upload  
-- DELETE: file owner or workspace admin

