-- =============================================================================
-- ORBIT COMMAND OS - Database Schema
-- Phase 1: Command Dock + Communication + AI
-- =============================================================================

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE channel_type AS ENUM ('public', 'private', 'board', 'item', 'dm');
CREATE TYPE ai_action AS ENUM (
  'summarize',
  'daily_digest', 
  'generate_tasks',
  'risk_radar',
  'automation_from_english',
  'rewrite'
);
CREATE TYPE presence_status AS ENUM ('online', 'away', 'busy', 'offline');

-- ============================================================================
-- USER DOCK PREFERENCES
-- ============================================================================

CREATE TABLE user_dock_prefs (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  dock_order TEXT[] DEFAULT ARRAY[
    'quick-add', 'message', 'inbox', 'automations', 
    'ai-copilot', 'search', 'focus', 'timer', 'recorder'
  ],
  enabled_actions TEXT[] DEFAULT ARRAY[
    'quick-add', 'message', 'inbox', 'automations', 
    'ai-copilot', 'search', 'focus', 'timer', 'recorder'
  ],
  collapsed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- WORKSPACE CHANNELS (Team Communication)
-- ============================================================================

CREATE TABLE workspace_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  type channel_type NOT NULL DEFAULT 'public',
  board_id UUID REFERENCES boards(id) ON DELETE CASCADE,
  item_id UUID REFERENCES board_items(id) ON DELETE CASCADE,
  is_archived BOOLEAN DEFAULT false,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  -- Ensure board channels are linked to a board
  CONSTRAINT valid_board_channel CHECK (
    (type = 'board' AND board_id IS NOT NULL) OR
    (type = 'item' AND item_id IS NOT NULL) OR
    (type IN ('public', 'private', 'dm') AND board_id IS NULL AND item_id IS NULL)
  )
);

-- Channel memberships
CREATE TABLE channel_memberships (
  channel_id UUID NOT NULL REFERENCES workspace_channels(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  is_muted BOOLEAN DEFAULT false,
  last_read_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (channel_id, user_id)
);

-- Channel messages
CREATE TABLE channel_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id UUID NOT NULL REFERENCES workspace_channels(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  attachments JSONB DEFAULT '[]'::jsonb,
  parent_message_id UUID REFERENCES channel_messages(id) ON DELETE SET NULL,
  is_edited BOOLEAN DEFAULT false,
  is_pinned BOOLEAN DEFAULT false,
  reactions JSONB DEFAULT '{}'::jsonb,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMPTZ
);

-- ============================================================================
-- REALTIME PRESENCE
-- ============================================================================

CREATE TABLE user_presence (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  status presence_status NOT NULL DEFAULT 'online',
  current_board_id UUID REFERENCES boards(id) ON DELETE SET NULL,
  current_item_id UUID REFERENCES board_items(id) ON DELETE SET NULL,
  last_seen_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- AI RUNS (Audit Trail)
-- ============================================================================

CREATE TABLE ai_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action ai_action NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  input JSONB NOT NULL,
  output JSONB,
  prompt_hash TEXT,
  model TEXT DEFAULT 'gemini-pro',
  tokens_used INTEGER DEFAULT 0,
  duration_ms INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'success', 'failed')),
  error JSONB,
  confirmed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- AUTOMATION EVENTS (Detailed Run Logs)
-- ============================================================================

CREATE TABLE automation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES automation_runs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  event_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Dock prefs
CREATE INDEX idx_user_dock_prefs_user ON user_dock_prefs(user_id);

-- Channels
CREATE INDEX idx_workspace_channels_workspace ON workspace_channels(workspace_id);
CREATE INDEX idx_workspace_channels_board ON workspace_channels(board_id) WHERE board_id IS NOT NULL;
CREATE INDEX idx_workspace_channels_item ON workspace_channels(item_id) WHERE item_id IS NOT NULL;
CREATE INDEX idx_workspace_channels_type ON workspace_channels(workspace_id, type);

-- Channel memberships
CREATE INDEX idx_channel_memberships_user ON channel_memberships(user_id);
CREATE INDEX idx_channel_memberships_channel ON channel_memberships(channel_id);

-- Channel messages
CREATE INDEX idx_channel_messages_channel ON channel_messages(channel_id);
CREATE INDEX idx_channel_messages_author ON channel_messages(author_id);
CREATE INDEX idx_channel_messages_created ON channel_messages(channel_id, created_at DESC);
CREATE INDEX idx_channel_messages_thread ON channel_messages(parent_message_id) WHERE parent_message_id IS NOT NULL;

-- Presence
CREATE INDEX idx_user_presence_workspace ON user_presence(workspace_id);
CREATE INDEX idx_user_presence_board ON user_presence(current_board_id) WHERE current_board_id IS NOT NULL;
CREATE INDEX idx_user_presence_last_seen ON user_presence(last_seen_at);

-- AI runs
CREATE INDEX idx_ai_runs_workspace ON ai_runs(workspace_id);
CREATE INDEX idx_ai_runs_user ON ai_runs(user_id);
CREATE INDEX idx_ai_runs_action ON ai_runs(action);
CREATE INDEX idx_ai_runs_entity ON ai_runs(entity_type, entity_id) WHERE entity_id IS NOT NULL;
CREATE INDEX idx_ai_runs_created ON ai_runs(created_at DESC);

-- Automation events
CREATE INDEX idx_automation_events_run ON automation_events(run_id);
CREATE INDEX idx_automation_events_type ON automation_events(event_type);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update updated_at on user_dock_prefs
CREATE TRIGGER update_user_dock_prefs_updated_at
  BEFORE UPDATE ON user_dock_prefs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Update updated_at on workspace_channels
CREATE TRIGGER update_workspace_channels_updated_at
  BEFORE UPDATE ON workspace_channels
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Update updated_at on channel_messages
CREATE TRIGGER update_channel_messages_updated_at
  BEFORE UPDATE ON channel_messages
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Check if user is a channel member
CREATE OR REPLACE FUNCTION is_channel_member(ch_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM channel_memberships
    WHERE channel_id = ch_id AND user_id = uid
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Check if user can access channel (member or public channel in workspace they belong to)
CREATE OR REPLACE FUNCTION can_access_channel(ch_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
DECLARE
  ch_record RECORD;
BEGIN
  SELECT * INTO ch_record FROM workspace_channels WHERE id = ch_id;
  
  IF ch_record IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check workspace membership
  IF NOT is_workspace_member(ch_record.workspace_id, uid) THEN
    RETURN FALSE;
  END IF;
  
  -- Public channels are accessible to all workspace members
  IF ch_record.type = 'public' THEN
    RETURN TRUE;
  END IF;
  
  -- Private channels require membership
  RETURN is_channel_member(ch_id, uid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Auto-create board channel when board is created
CREATE OR REPLACE FUNCTION create_board_channel()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO workspace_channels (workspace_id, name, type, board_id, created_by)
  VALUES (NEW.workspace_id, NEW.name || ' Discussion', 'board', NEW.id, NEW.created_by);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER auto_create_board_channel
  AFTER INSERT ON boards
  FOR EACH ROW EXECUTE FUNCTION create_board_channel();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE user_dock_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_events ENABLE ROW LEVEL SECURITY;

-- User Dock Prefs: Users can only manage their own preferences
CREATE POLICY "Users can view own dock prefs"
  ON user_dock_prefs FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own dock prefs"
  ON user_dock_prefs FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own dock prefs"
  ON user_dock_prefs FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Channels: Workspace members can see public channels, members can see private
CREATE POLICY "Workspace members can view accessible channels"
  ON workspace_channels FOR SELECT
  USING (can_access_channel(id, auth.uid()));

CREATE POLICY "Workspace admins can create channels"
  ON workspace_channels FOR INSERT
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid()) OR
    (type = 'public' AND is_workspace_member(workspace_id, auth.uid()))
  );

CREATE POLICY "Channel admins can update channels"
  ON workspace_channels FOR UPDATE
  USING (
    can_manage_workspace(workspace_id, auth.uid()) OR
    EXISTS (
      SELECT 1 FROM channel_memberships
      WHERE channel_id = workspace_channels.id
      AND user_id = auth.uid()
      AND role IN ('owner', 'admin')
    )
  );

CREATE POLICY "Channel admins can delete channels"
  ON workspace_channels FOR DELETE
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- Channel Memberships
CREATE POLICY "Members can view channel memberships"
  ON channel_memberships FOR SELECT
  USING (is_channel_member(channel_id, auth.uid()));

CREATE POLICY "Channel admins can manage memberships"
  ON channel_memberships FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM workspace_channels wc
      WHERE wc.id = channel_id
      AND (
        can_manage_workspace(wc.workspace_id, auth.uid()) OR
        EXISTS (
          SELECT 1 FROM channel_memberships cm
          WHERE cm.channel_id = channel_id
          AND cm.user_id = auth.uid()
          AND cm.role IN ('owner', 'admin')
        )
      )
    )
  );

CREATE POLICY "Users can leave channels"
  ON channel_memberships FOR DELETE
  USING (user_id = auth.uid());

-- Channel Messages
CREATE POLICY "Channel members can view messages"
  ON channel_messages FOR SELECT
  USING (can_access_channel(channel_id, auth.uid()));

CREATE POLICY "Channel members can send messages"
  ON channel_messages FOR INSERT
  WITH CHECK (
    can_access_channel(channel_id, auth.uid()) AND
    author_id = auth.uid()
  );

CREATE POLICY "Authors can update own messages"
  ON channel_messages FOR UPDATE
  USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Authors can delete own messages"
  ON channel_messages FOR DELETE
  USING (author_id = auth.uid());

-- User Presence: Workspace members can view presence
CREATE POLICY "Workspace members can view presence"
  ON user_presence FOR SELECT
  USING (
    workspace_id IS NULL OR
    is_workspace_member(workspace_id, auth.uid())
  );

CREATE POLICY "Users can update own presence"
  ON user_presence FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own presence status"
  ON user_presence FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- AI Runs: Users can view their own runs, workspace admins can view all
CREATE POLICY "Users can view own AI runs"
  ON ai_runs FOR SELECT
  USING (
    user_id = auth.uid() OR
    can_manage_workspace(workspace_id, auth.uid())
  );

CREATE POLICY "Users can create AI runs"
  ON ai_runs FOR INSERT
  WITH CHECK (
    user_id = auth.uid() AND
    is_workspace_member(workspace_id, auth.uid())
  );

CREATE POLICY "Users can update own AI runs"
  ON ai_runs FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Automation Events: Workspace members can view
CREATE POLICY "Workspace members can view automation events"
  ON automation_events FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM automation_runs ar
      JOIN automation_rules arule ON arule.id = ar.rule_id
      WHERE ar.id = automation_events.run_id
      AND is_workspace_member(arule.workspace_id, auth.uid())
    )
  );

-- ============================================================================
-- SEED DEFAULT CHANNELS
-- ============================================================================

-- Function to create default channels for a workspace
CREATE OR REPLACE FUNCTION create_default_channels(ws_id UUID, creator_id UUID)
RETURNS void AS $$
BEGIN
  -- General channel
  INSERT INTO workspace_channels (workspace_id, name, description, type, created_by)
  VALUES (ws_id, 'general', 'General discussions for the workspace', 'public', creator_id);
  
  -- Announcements channel
  INSERT INTO workspace_channels (workspace_id, name, description, type, created_by)
  VALUES (ws_id, 'announcements', 'Important announcements', 'public', creator_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

