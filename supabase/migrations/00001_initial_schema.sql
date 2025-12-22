-- MPB Orbit - Initial Database Schema
-- This migration creates all tables, enums, helper functions, and triggers

-- ============================================================================
-- EXTENSIONS
-- ============================================================================
-- Note: uuid-ossp is already enabled in Supabase, using gen_random_uuid() instead
-- which is native to PostgreSQL 13+ and doesn't require an extension

-- ============================================================================
-- ENUMS
-- ============================================================================

-- Workspace membership roles
CREATE TYPE workspace_role AS ENUM ('owner', 'admin', 'member', 'viewer');

-- Board membership roles
CREATE TYPE board_role AS ENUM ('admin', 'member', 'viewer');

-- Membership status
CREATE TYPE membership_status AS ENUM ('active', 'pending', 'inactive');

-- Column types for board columns
CREATE TYPE column_type AS ENUM (
  'text', 'number', 'status', 'date', 'person', 'checkbox', 'tags', 'link'
);

-- Notification types
CREATE TYPE notification_type AS ENUM (
  'mention', 'assignment', 'status_change', 'due_soon', 'comment'
);

-- Entity types for activity log
CREATE TYPE entity_type AS ENUM (
  'item', 'cell', 'comment', 'attachment', 'member', 'board', 'group'
);

-- Action types for activity log
CREATE TYPE action_type AS ENUM ('created', 'updated', 'deleted');

-- ============================================================================
-- TABLES
-- ============================================================================

-- Profiles (linked to auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Workspaces
CREATE TABLE workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Workspace Memberships (join table)
CREATE TABLE workspace_memberships (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role workspace_role NOT NULL DEFAULT 'member',
  status membership_status NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);

-- Boards
CREATE TABLE boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Board Memberships (optional board-level permissions)
CREATE TABLE board_memberships (
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role board_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (board_id, user_id)
);

-- Board Groups (like "To Do", "In Progress", etc.)
CREATE TABLE board_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  color TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Board Columns (schema per board)
CREATE TABLE board_columns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  key TEXT NOT NULL, -- Stable key for the column
  name TEXT NOT NULL, -- Display name (can be renamed)
  type column_type NOT NULL DEFAULT 'text',
  config JSONB DEFAULT '{}'::jsonb NOT NULL, -- Type-specific configuration
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (board_id, key)
);

-- Board Items (rows/tasks)
CREATE TABLE board_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES board_groups(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  assignee_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  due_date DATE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Item Cells (values per item per column)
CREATE TABLE item_cells (
  item_id UUID NOT NULL REFERENCES board_items(id) ON DELETE CASCADE,
  column_id UUID NOT NULL REFERENCES board_columns(id) ON DELETE CASCADE,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  PRIMARY KEY (item_id, column_id)
);

-- Item Comments
CREATE TABLE item_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES board_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Item Attachments
CREATE TABLE item_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES board_items(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Activity Log
CREATE TABLE activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  entity_type entity_type NOT NULL,
  entity_id UUID NOT NULL,
  action action_type NOT NULL,
  diff JSONB DEFAULT '[]'::jsonb NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Workspace memberships
CREATE INDEX idx_workspace_memberships_user ON workspace_memberships(user_id);
CREATE INDEX idx_workspace_memberships_workspace ON workspace_memberships(workspace_id);

-- Boards
CREATE INDEX idx_boards_workspace ON boards(workspace_id);

-- Board groups
CREATE INDEX idx_board_groups_board ON board_groups(board_id);
CREATE INDEX idx_board_groups_position ON board_groups(board_id, position);

-- Board columns
CREATE INDEX idx_board_columns_board ON board_columns(board_id);
CREATE INDEX idx_board_columns_position ON board_columns(board_id, position);

-- Board items
CREATE INDEX idx_board_items_board ON board_items(board_id);
CREATE INDEX idx_board_items_group ON board_items(group_id);
CREATE INDEX idx_board_items_assignee ON board_items(assignee_id);
CREATE INDEX idx_board_items_due_date ON board_items(due_date);
CREATE INDEX idx_board_items_position ON board_items(group_id, position);

-- Item cells
CREATE INDEX idx_item_cells_item ON item_cells(item_id);
CREATE INDEX idx_item_cells_column ON item_cells(column_id);

-- Item comments
CREATE INDEX idx_item_comments_item ON item_comments(item_id);
CREATE INDEX idx_item_comments_user ON item_comments(user_id);

-- Item attachments
CREATE INDEX idx_item_attachments_item ON item_attachments(item_id);

-- Notifications
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_unread ON notifications(user_id, read_at) WHERE read_at IS NULL;
CREATE INDEX idx_notifications_workspace ON notifications(workspace_id);

-- Activity log
CREATE INDEX idx_activity_log_workspace ON activity_log(workspace_id);
CREATE INDEX idx_activity_log_entity ON activity_log(entity_type, entity_id);
CREATE INDEX idx_activity_log_actor ON activity_log(actor_id);
CREATE INDEX idx_activity_log_created ON activity_log(created_at DESC);

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Check if a user is a member of a workspace
 */
CREATE OR REPLACE FUNCTION is_workspace_member(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_memberships
    WHERE workspace_id = ws_id 
      AND user_id = uid 
      AND status = 'active'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Get a user's role in a workspace
 */
CREATE OR REPLACE FUNCTION workspace_role(ws_id UUID, uid UUID)
RETURNS TEXT AS $$
  SELECT role::TEXT FROM workspace_memberships
  WHERE workspace_id = ws_id 
    AND user_id = uid 
    AND status = 'active';
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Check if a user can manage a workspace (owner or admin)
 */
CREATE OR REPLACE FUNCTION can_manage_workspace(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_memberships
    WHERE workspace_id = ws_id 
      AND user_id = uid 
      AND status = 'active' 
      AND role IN ('owner', 'admin')
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Check if a user is the owner of a workspace
 */
CREATE OR REPLACE FUNCTION is_workspace_owner(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM workspace_memberships
    WHERE workspace_id = ws_id 
      AND user_id = uid 
      AND status = 'active' 
      AND role = 'owner'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Get workspace_id from a board_id
 */
CREATE OR REPLACE FUNCTION get_workspace_from_board(b_id UUID)
RETURNS UUID AS $$
  SELECT workspace_id FROM boards WHERE id = b_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Get workspace_id from an item_id
 */
CREATE OR REPLACE FUNCTION get_workspace_from_item(i_id UUID)
RETURNS UUID AS $$
  SELECT b.workspace_id 
  FROM board_items bi 
  JOIN boards b ON bi.board_id = b.id 
  WHERE bi.id = i_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Check if user can edit items in a board
 * (workspace member with owner/admin/member role, or board admin/member)
 */
CREATE OR REPLACE FUNCTION can_edit_board_items(b_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  b_role TEXT;
BEGIN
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

-- ============================================================================
-- TRIGGERS
-- ============================================================================

/**
 * Automatically create a profile when a new user signs up
 */
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

/**
 * Update the updated_at timestamp on board_items
 */
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_board_items_updated_at
  BEFORE UPDATE ON board_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update the updated_at timestamp on item_cells
 */
CREATE TRIGGER update_item_cells_updated_at
  BEFORE UPDATE ON item_cells
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Automatically add creator as owner when workspace is created
 */
CREATE OR REPLACE FUNCTION add_workspace_owner()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO workspace_memberships (workspace_id, user_id, role, status)
  VALUES (NEW.id, NEW.created_by, 'owner', 'active');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_workspace_created
  AFTER INSERT ON workspaces
  FOR EACH ROW EXECUTE FUNCTION add_workspace_owner();

/**
 * Create default groups when a board is created
 */
CREATE OR REPLACE FUNCTION create_default_board_groups()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO board_groups (board_id, name, position, color) VALUES
    (NEW.id, 'To Do', 0, '#6b7280'),
    (NEW.id, 'In Progress', 1, '#f59e0b'),
    (NEW.id, 'Done', 2, '#10b981');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_board_created
  AFTER INSERT ON boards
  FOR EACH ROW EXECUTE FUNCTION create_default_board_groups();

/**
 * Create default columns when a board is created
 */
CREATE OR REPLACE FUNCTION create_default_board_columns()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO board_columns (board_id, key, name, type, config, position) VALUES
    (NEW.id, 'status', 'Status', 'status', 
     '{"options": [
       {"id": "todo", "label": "To Do", "color": "#6b7280"},
       {"id": "in_progress", "label": "In Progress", "color": "#f59e0b"},
       {"id": "review", "label": "Review", "color": "#8b5cf6"},
       {"id": "done", "label": "Done", "color": "#10b981"}
     ]}'::jsonb, 0),
    (NEW.id, 'assignee', 'Assignee', 'person', '{}'::jsonb, 1),
    (NEW.id, 'due_date', 'Due Date', 'date', '{}'::jsonb, 2),
    (NEW.id, 'priority', 'Priority', 'status',
     '{"options": [
       {"id": "low", "label": "Low", "color": "#6b7280"},
       {"id": "medium", "label": "Medium", "color": "#f59e0b"},
       {"id": "high", "label": "High", "color": "#ef4444"}
     ]}'::jsonb, 3),
    (NEW.id, 'notes', 'Notes', 'text', '{"maxLength": 1000}'::jsonb, 4);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_board_created_columns
  AFTER INSERT ON boards
  FOR EACH ROW EXECUTE FUNCTION create_default_board_columns();

