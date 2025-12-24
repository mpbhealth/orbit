-- ============================================================================
-- ORBIT UNIVERSE LAYER - Personal Stations, Galaxy Quicklinks, Role Templates
-- Migration: 00014_orbit_universe_layer.sql
-- ============================================================================
-- This migration creates the foundation for the Orbit Universe experience:
-- - Personal Workstation (Station) per user per workspace
-- - Galaxy Quicklinks (user-managed URL tiles organized into galaxies)
-- - Enhanced Command Dock preferences (per-workspace)
-- - Role Templates (Concierge, Sales, Accounting, IT, Leadership)
-- ============================================================================

-- ============================================================================
-- ENUMS
-- ============================================================================

-- Station widget types
CREATE TYPE station_widget_type AS ENUM (
  'mission_briefing',
  'my_work',
  'mentions',
  'queue',
  'kpi',
  'quicklinks',
  'channel_feed',
  'board_list',
  'calendar_preview',
  'recent_activity',
  'team_workload',
  'integration_signals'
);

-- Role template keys
CREATE TYPE role_template_key AS ENUM (
  'concierge',
  'sales',
  'accounting',
  'it',
  'leadership',
  'custom'
);

-- Quicklink open behavior
CREATE TYPE quicklink_open_behavior AS ENUM (
  'new_tab',
  'same_tab',
  'modal'
);

-- ============================================================================
-- A) STATION SYSTEM
-- ============================================================================

-- User Stations (one per user per workspace)
CREATE TABLE user_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'My Station',
  layout_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_user_station_per_workspace UNIQUE (workspace_id, user_id)
);

-- Station Widgets
CREATE TABLE station_widgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES user_stations(id) ON DELETE CASCADE,
  type station_widget_type NOT NULL,
  title TEXT NOT NULL,
  position JSONB NOT NULL DEFAULT '{"x": 0, "y": 0, "w": 2, "h": 2}'::jsonb,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- User Station Preferences
CREATE TABLE user_station_prefs (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  theme JSONB DEFAULT NULL,
  grid_cols INTEGER DEFAULT 12,
  compact_mode BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, workspace_id)
);

-- ============================================================================
-- B) GALAXY QUICKLINKS
-- ============================================================================

-- Quicklink Galaxies (folders/categories for links)
CREATE TABLE quicklink_galaxies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  is_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Quicklinks (individual planet tiles)
CREATE TABLE quicklinks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  galaxy_id UUID NOT NULL REFERENCES quicklink_galaxies(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  icon_url TEXT,
  emoji TEXT,
  color TEXT,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  open_in quicklink_open_behavior NOT NULL DEFAULT 'new_tab',
  position INTEGER NOT NULL DEFAULT 0,
  visit_count INTEGER NOT NULL DEFAULT 0,
  last_visited_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- C) COMMAND DOCK PREFERENCES (Enhanced - per workspace)
-- ============================================================================

-- Drop existing user_dock_prefs if it exists and recreate with workspace scope
DO $$
BEGIN
  -- Check if old table exists without workspace_id
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_dock_prefs' 
    AND column_name = 'user_id'
    AND table_schema = 'public'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'user_dock_prefs' 
    AND column_name = 'workspace_id'
    AND table_schema = 'public'
  ) THEN
    -- Add workspace_id column to existing table
    ALTER TABLE user_dock_prefs 
      ADD COLUMN workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE;
    
    -- Drop old primary key
    ALTER TABLE user_dock_prefs DROP CONSTRAINT IF EXISTS user_dock_prefs_pkey;
    
    -- Rename columns to match new schema
    ALTER TABLE user_dock_prefs RENAME COLUMN dock_order TO layout;
    ALTER TABLE user_dock_prefs DROP COLUMN IF EXISTS enabled_actions;
    ALTER TABLE user_dock_prefs DROP COLUMN IF EXISTS collapsed;
    
    -- Update layout column type if needed
    ALTER TABLE user_dock_prefs ALTER COLUMN layout TYPE JSONB USING layout::jsonb;
    
    -- Add new primary key
    ALTER TABLE user_dock_prefs ADD PRIMARY KEY (user_id, workspace_id);
  END IF;
END $$;

-- If table doesn't exist at all, create it
CREATE TABLE IF NOT EXISTS user_dock_prefs (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  layout JSONB NOT NULL DEFAULT '{
    "actions": [
      {"id": "quick-add", "enabled": true, "position": 0},
      {"id": "quicklinks", "enabled": true, "position": 1},
      {"id": "search", "enabled": true, "position": 2},
      {"id": "my-work", "enabled": true, "position": 3},
      {"id": "inbox", "enabled": true, "position": 4},
      {"id": "automations", "enabled": true, "position": 5},
      {"id": "ai-copilot", "enabled": true, "position": 6},
      {"id": "messages", "enabled": true, "position": 7}
    ],
    "collapsed": false
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, workspace_id)
);

-- ============================================================================
-- D) ROLE TEMPLATES
-- ============================================================================

-- Role Templates (workspace-level template definitions)
CREATE TABLE role_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  key role_template_key NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  station_seed JSONB NOT NULL DEFAULT '{}'::jsonb,
  dock_seed JSONB NOT NULL DEFAULT '{}'::jsonb,
  quicklinks_seed JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_role_template_per_workspace UNIQUE (workspace_id, key)
);

-- User Role Profile (assigned role per user per workspace)
CREATE TABLE user_role_profile (
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_key role_template_key NOT NULL,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, user_id)
);

-- Station Sessions (optional: track shift starts)
CREATE TABLE station_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES user_stations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  duration_minutes INTEGER GENERATED ALWAYS AS (
    CASE 
      WHEN ended_at IS NOT NULL 
      THEN EXTRACT(EPOCH FROM (ended_at - started_at)) / 60
      ELSE NULL
    END
  ) STORED,
  notes TEXT
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- User Stations
CREATE INDEX idx_user_stations_workspace ON user_stations(workspace_id);
CREATE INDEX idx_user_stations_user ON user_stations(user_id);
CREATE INDEX idx_user_stations_lookup ON user_stations(workspace_id, user_id);

-- Station Widgets
CREATE INDEX idx_station_widgets_station ON station_widgets(station_id);
CREATE INDEX idx_station_widgets_type ON station_widgets(type);

-- Quicklink Galaxies
CREATE INDEX idx_quicklink_galaxies_workspace ON quicklink_galaxies(workspace_id);
CREATE INDEX idx_quicklink_galaxies_owner ON quicklink_galaxies(owner_id);
CREATE INDEX idx_quicklink_galaxies_lookup ON quicklink_galaxies(workspace_id, owner_id);

-- Quicklinks
CREATE INDEX idx_quicklinks_galaxy ON quicklinks(galaxy_id);
CREATE INDEX idx_quicklinks_workspace ON quicklinks(workspace_id);
CREATE INDEX idx_quicklinks_owner ON quicklinks(owner_id);
CREATE INDEX idx_quicklinks_pinned ON quicklinks(owner_id, is_pinned) WHERE is_pinned = TRUE;

-- Role Templates
CREATE INDEX idx_role_templates_workspace ON role_templates(workspace_id);
CREATE INDEX idx_role_templates_key ON role_templates(key);
CREATE INDEX idx_role_templates_default ON role_templates(is_default) WHERE is_default = TRUE;

-- User Role Profile
CREATE INDEX idx_user_role_profile_workspace ON user_role_profile(workspace_id);
CREATE INDEX idx_user_role_profile_user ON user_role_profile(user_id);

-- Station Sessions
CREATE INDEX idx_station_sessions_station ON station_sessions(station_id);
CREATE INDEX idx_station_sessions_user ON station_sessions(user_id);
CREATE INDEX idx_station_sessions_active ON station_sessions(user_id, ended_at) WHERE ended_at IS NULL;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Check if user is a workspace admin (owner or admin role)
 */
CREATE OR REPLACE FUNCTION is_workspace_admin(ws_id UUID, uid UUID)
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
 * Get station owner's user_id from station_id
 */
CREATE OR REPLACE FUNCTION get_station_owner(s_id UUID)
RETURNS UUID AS $$
  SELECT user_id FROM user_stations WHERE id = s_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Get workspace_id from station_id
 */
CREATE OR REPLACE FUNCTION get_workspace_from_station(s_id UUID)
RETURNS UUID AS $$
  SELECT workspace_id FROM user_stations WHERE id = s_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Get galaxy owner's user_id from galaxy_id
 */
CREATE OR REPLACE FUNCTION get_galaxy_owner(g_id UUID)
RETURNS UUID AS $$
  SELECT owner_id FROM quicklink_galaxies WHERE id = g_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Get workspace_id from galaxy_id
 */
CREATE OR REPLACE FUNCTION get_workspace_from_galaxy(g_id UUID)
RETURNS UUID AS $$
  SELECT workspace_id FROM quicklink_galaxies WHERE id = g_id;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

/**
 * Create a user station from a role template
 */
CREATE OR REPLACE FUNCTION create_station_from_template(
  p_workspace_id UUID,
  p_user_id UUID,
  p_template_key role_template_key
)
RETURNS UUID AS $$
DECLARE
  v_station_id UUID;
  v_template RECORD;
  v_widget JSONB;
  v_galaxy JSONB;
  v_galaxy_id UUID;
  v_link JSONB;
BEGIN
  -- Get template (workspace-specific or global default)
  SELECT * INTO v_template 
  FROM role_templates 
  WHERE (workspace_id = p_workspace_id OR workspace_id IS NULL)
    AND key = p_template_key
  ORDER BY workspace_id NULLS LAST
  LIMIT 1;
  
  IF v_template IS NULL THEN
    RAISE EXCEPTION 'Template not found: %', p_template_key;
  END IF;
  
  -- Create the station
  INSERT INTO user_stations (workspace_id, user_id, name)
  VALUES (p_workspace_id, p_user_id, v_template.name || ' Station')
  RETURNING id INTO v_station_id;
  
  -- Create widgets from station_seed
  IF v_template.station_seed ? 'widgets' THEN
    FOR v_widget IN SELECT * FROM jsonb_array_elements(v_template.station_seed->'widgets')
    LOOP
      INSERT INTO station_widgets (station_id, type, title, position, config, is_pinned)
      VALUES (
        v_station_id,
        (v_widget->>'type')::station_widget_type,
        COALESCE(v_widget->>'title', v_widget->>'type'),
        COALESCE(v_widget->'position', '{"x":0,"y":0,"w":2,"h":2}'::jsonb),
        COALESCE(v_widget->'config', '{}'::jsonb),
        COALESCE((v_widget->>'is_pinned')::boolean, FALSE)
      );
    END LOOP;
  END IF;
  
  -- Create dock preferences from dock_seed
  IF v_template.dock_seed IS NOT NULL AND v_template.dock_seed != '{}'::jsonb THEN
    INSERT INTO user_dock_prefs (user_id, workspace_id, layout)
    VALUES (p_user_id, p_workspace_id, v_template.dock_seed)
    ON CONFLICT (user_id, workspace_id) DO UPDATE SET layout = v_template.dock_seed;
  END IF;
  
  -- Create quicklink galaxies from quicklinks_seed
  IF jsonb_array_length(COALESCE(v_template.quicklinks_seed, '[]'::jsonb)) > 0 THEN
    FOR v_galaxy IN SELECT * FROM jsonb_array_elements(v_template.quicklinks_seed)
    LOOP
      -- Create the galaxy
      INSERT INTO quicklink_galaxies (workspace_id, owner_id, name, icon, color, position)
      VALUES (
        p_workspace_id,
        p_user_id,
        v_galaxy->>'name',
        v_galaxy->>'icon',
        v_galaxy->>'color',
        COALESCE((v_galaxy->>'position')::integer, 0)
      )
      RETURNING id INTO v_galaxy_id;
      
      -- Create links in the galaxy
      IF v_galaxy ? 'links' THEN
        FOR v_link IN SELECT * FROM jsonb_array_elements(v_galaxy->'links')
        LOOP
          INSERT INTO quicklinks (galaxy_id, workspace_id, owner_id, label, url, emoji, color, position)
          VALUES (
            v_galaxy_id,
            p_workspace_id,
            p_user_id,
            v_link->>'label',
            v_link->>'url',
            v_link->>'emoji',
            v_link->>'color',
            COALESCE((v_link->>'position')::integer, 0)
          );
        END LOOP;
      END IF;
    END LOOP;
  END IF;
  
  -- Create user role profile
  INSERT INTO user_role_profile (workspace_id, user_id, role_key)
  VALUES (p_workspace_id, p_user_id, p_template_key)
  ON CONFLICT (workspace_id, user_id) DO UPDATE SET role_key = p_template_key;
  
  RETURN v_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

/**
 * Check if user has completed station onboarding for a workspace
 */
CREATE OR REPLACE FUNCTION has_station_for_workspace(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_stations
    WHERE workspace_id = ws_id AND user_id = uid
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

/**
 * Update updated_at timestamp on user_stations
 */
CREATE TRIGGER update_user_stations_updated_at
  BEFORE UPDATE ON user_stations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on station_widgets
 */
CREATE TRIGGER update_station_widgets_updated_at
  BEFORE UPDATE ON station_widgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on quicklink_galaxies
 */
CREATE TRIGGER update_quicklink_galaxies_updated_at
  BEFORE UPDATE ON quicklink_galaxies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on quicklinks
 */
CREATE TRIGGER update_quicklinks_updated_at
  BEFORE UPDATE ON quicklinks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on role_templates
 */
CREATE TRIGGER update_role_templates_updated_at
  BEFORE UPDATE ON role_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on user_role_profile
 */
CREATE TRIGGER update_user_role_profile_updated_at
  BEFORE UPDATE ON user_role_profile
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on user_station_prefs
 */
CREATE TRIGGER update_user_station_prefs_updated_at
  BEFORE UPDATE ON user_station_prefs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

/**
 * Update updated_at timestamp on user_dock_prefs
 */
CREATE TRIGGER update_user_dock_prefs_updated_at
  BEFORE UPDATE ON user_dock_prefs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on all new tables
ALTER TABLE user_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE station_widgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_station_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE quicklink_galaxies ENABLE ROW LEVEL SECURITY;
ALTER TABLE quicklinks ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_role_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE station_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_dock_prefs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- USER_STATIONS POLICIES
-- ============================================================================

-- Users can view their own station
CREATE POLICY "Users can view own station"
  ON user_stations FOR SELECT
  USING (user_id = auth.uid());

-- Workspace admins can view any station in their workspace (for support)
CREATE POLICY "Admins can view workspace stations"
  ON user_stations FOR SELECT
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Users can create their own station
CREATE POLICY "Users can create own station"
  ON user_stations FOR INSERT
  WITH CHECK (
    user_id = auth.uid() 
    AND is_workspace_member(workspace_id, auth.uid())
  );

-- Only station owner can update their station
CREATE POLICY "Users can update own station"
  ON user_stations FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Only station owner can delete their station
CREATE POLICY "Users can delete own station"
  ON user_stations FOR DELETE
  USING (user_id = auth.uid());

-- ============================================================================
-- STATION_WIDGETS POLICIES
-- ============================================================================

-- Users can view their own widgets
CREATE POLICY "Users can view own widgets"
  ON station_widgets FOR SELECT
  USING (get_station_owner(station_id) = auth.uid());

-- Admins can view workspace widgets (read-only)
CREATE POLICY "Admins can view workspace widgets"
  ON station_widgets FOR SELECT
  USING (is_workspace_admin(get_workspace_from_station(station_id), auth.uid()));

-- Users can create widgets for their own station
CREATE POLICY "Users can create own widgets"
  ON station_widgets FOR INSERT
  WITH CHECK (get_station_owner(station_id) = auth.uid());

-- Users can update their own widgets
CREATE POLICY "Users can update own widgets"
  ON station_widgets FOR UPDATE
  USING (get_station_owner(station_id) = auth.uid())
  WITH CHECK (get_station_owner(station_id) = auth.uid());

-- Users can delete their own widgets
CREATE POLICY "Users can delete own widgets"
  ON station_widgets FOR DELETE
  USING (get_station_owner(station_id) = auth.uid());

-- ============================================================================
-- USER_STATION_PREFS POLICIES
-- ============================================================================

-- Users can view their own preferences
CREATE POLICY "Users can view own station prefs"
  ON user_station_prefs FOR SELECT
  USING (user_id = auth.uid());

-- Users can create their own preferences
CREATE POLICY "Users can create own station prefs"
  ON user_station_prefs FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND is_workspace_member(workspace_id, auth.uid())
  );

-- Users can update their own preferences
CREATE POLICY "Users can update own station prefs"
  ON user_station_prefs FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- QUICKLINK_GALAXIES POLICIES
-- ============================================================================

-- Users can view their own galaxies
CREATE POLICY "Users can view own galaxies"
  ON quicklink_galaxies FOR SELECT
  USING (owner_id = auth.uid());

-- Admins can view workspace galaxies (read-only)
CREATE POLICY "Admins can view workspace galaxies"
  ON quicklink_galaxies FOR SELECT
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Users can create their own galaxies
CREATE POLICY "Users can create own galaxies"
  ON quicklink_galaxies FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND is_workspace_member(workspace_id, auth.uid())
  );

-- Users can update their own galaxies
CREATE POLICY "Users can update own galaxies"
  ON quicklink_galaxies FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Users can delete their own galaxies
CREATE POLICY "Users can delete own galaxies"
  ON quicklink_galaxies FOR DELETE
  USING (owner_id = auth.uid());

-- ============================================================================
-- QUICKLINKS POLICIES
-- ============================================================================

-- Users can view their own quicklinks
CREATE POLICY "Users can view own quicklinks"
  ON quicklinks FOR SELECT
  USING (owner_id = auth.uid());

-- Admins can view workspace quicklinks (read-only)
CREATE POLICY "Admins can view workspace quicklinks"
  ON quicklinks FOR SELECT
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Users can create their own quicklinks
CREATE POLICY "Users can create own quicklinks"
  ON quicklinks FOR INSERT
  WITH CHECK (
    owner_id = auth.uid()
    AND is_workspace_member(workspace_id, auth.uid())
    AND get_galaxy_owner(galaxy_id) = auth.uid()
  );

-- Users can update their own quicklinks
CREATE POLICY "Users can update own quicklinks"
  ON quicklinks FOR UPDATE
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

-- Users can delete their own quicklinks
CREATE POLICY "Users can delete own quicklinks"
  ON quicklinks FOR DELETE
  USING (owner_id = auth.uid());

-- ============================================================================
-- USER_DOCK_PREFS POLICIES
-- ============================================================================

-- Users can view their own dock prefs
CREATE POLICY "Users can view own dock prefs"
  ON user_dock_prefs FOR SELECT
  USING (user_id = auth.uid());

-- Users can create their own dock prefs
CREATE POLICY "Users can create own dock prefs"
  ON user_dock_prefs FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND is_workspace_member(workspace_id, auth.uid())
  );

-- Users can update their own dock prefs
CREATE POLICY "Users can update own dock prefs"
  ON user_dock_prefs FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- ROLE_TEMPLATES POLICIES
-- ============================================================================

-- All workspace members can view role templates
CREATE POLICY "Members can view role templates"
  ON role_templates FOR SELECT
  USING (
    workspace_id IS NULL  -- Global templates
    OR is_workspace_member(workspace_id, auth.uid())
  );

-- Only admins can create role templates
CREATE POLICY "Admins can create role templates"
  ON role_templates FOR INSERT
  WITH CHECK (
    workspace_id IS NULL  -- Only superadmins can create global
    OR is_workspace_admin(workspace_id, auth.uid())
  );

-- Only admins can update role templates
CREATE POLICY "Admins can update role templates"
  ON role_templates FOR UPDATE
  USING (
    workspace_id IS NOT NULL 
    AND is_workspace_admin(workspace_id, auth.uid())
  )
  WITH CHECK (is_workspace_admin(workspace_id, auth.uid()));

-- Only admins can delete role templates
CREATE POLICY "Admins can delete role templates"
  ON role_templates FOR DELETE
  USING (
    workspace_id IS NOT NULL 
    AND is_workspace_admin(workspace_id, auth.uid())
  );

-- ============================================================================
-- USER_ROLE_PROFILE POLICIES
-- ============================================================================

-- Users can view their own role profile
CREATE POLICY "Users can view own role profile"
  ON user_role_profile FOR SELECT
  USING (user_id = auth.uid());

-- Admins can view all role profiles in workspace
CREATE POLICY "Admins can view workspace role profiles"
  ON user_role_profile FOR SELECT
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Users can create their own role profile (during onboarding)
CREATE POLICY "Users can create own role profile"
  ON user_role_profile FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND is_workspace_member(workspace_id, auth.uid())
  );

-- Admins can create/assign role profiles
CREATE POLICY "Admins can create role profiles"
  ON user_role_profile FOR INSERT
  WITH CHECK (is_workspace_admin(workspace_id, auth.uid()));

-- Users can update their own role profile
CREATE POLICY "Users can update own role profile"
  ON user_role_profile FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Admins can update any role profile in workspace
CREATE POLICY "Admins can update workspace role profiles"
  ON user_role_profile FOR UPDATE
  USING (is_workspace_admin(workspace_id, auth.uid()))
  WITH CHECK (is_workspace_admin(workspace_id, auth.uid()));

-- ============================================================================
-- STATION_SESSIONS POLICIES
-- ============================================================================

-- Users can view their own sessions
CREATE POLICY "Users can view own sessions"
  ON station_sessions FOR SELECT
  USING (user_id = auth.uid());

-- Users can create their own sessions
CREATE POLICY "Users can create own sessions"
  ON station_sessions FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Users can update their own sessions
CREATE POLICY "Users can update own sessions"
  ON station_sessions FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- SEED DEFAULT GLOBAL ROLE TEMPLATES
-- ============================================================================

INSERT INTO role_templates (workspace_id, key, name, description, icon, color, station_seed, dock_seed, quicklinks_seed, is_default)
VALUES 
-- Concierge Template
(NULL, 'concierge', 'Concierge', 'Front desk, patient intake, and customer service workflows', 'HeadphonesIcon', 'cyan',
'{
  "widgets": [
    {"type": "mission_briefing", "title": "Today''s Mission", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "queue", "title": "Patient Queue", "position": {"x": 4, "y": 0, "w": 4, "h": 3}},
    {"type": "my_work", "title": "My Tasks", "position": {"x": 0, "y": 2, "w": 4, "h": 3}},
    {"type": "mentions", "title": "Mentions", "position": {"x": 8, "y": 0, "w": 4, "h": 2}},
    {"type": "quicklinks", "title": "Quick Links", "position": {"x": 8, "y": 2, "w": 4, "h": 2}, "is_pinned": true},
    {"type": "board_list", "title": "Boards", "position": {"x": 0, "y": 5, "w": 6, "h": 2}}
  ]
}'::jsonb,
'{
  "actions": [
    {"id": "quick-add", "enabled": true, "position": 0},
    {"id": "quicklinks", "enabled": true, "position": 1},
    {"id": "search", "enabled": true, "position": 2},
    {"id": "inbox", "enabled": true, "position": 3},
    {"id": "messages", "enabled": true, "position": 4}
  ],
  "collapsed": false
}'::jsonb,
'[
  {
    "name": "Concierge Tools",
    "icon": "HeadphonesIcon",
    "color": "cyan",
    "position": 0,
    "links": [
      {"label": "Concierge Portal", "url": "#/portal/concierge", "emoji": "🎧", "position": 0},
      {"label": "Check-In System", "url": "#/checkin", "emoji": "✅", "position": 1},
      {"label": "Appointment Calendar", "url": "#/calendar", "emoji": "📅", "position": 2},
      {"label": "Patient Lookup", "url": "#/patients", "emoji": "🔍", "position": 3}
    ]
  },
  {
    "name": "Quick References",
    "icon": "BookOpenIcon",
    "color": "violet",
    "position": 1,
    "links": [
      {"label": "Staff Directory", "url": "#/directory", "emoji": "👥", "position": 0},
      {"label": "FAQ & Policies", "url": "#/docs/faq", "emoji": "📋", "position": 1}
    ]
  }
]'::jsonb,
TRUE),

-- Sales Template
(NULL, 'sales', 'Sales', 'Lead management, pipeline tracking, and deal workflows', 'TrendingUpIcon', 'emerald',
'{
  "widgets": [
    {"type": "mission_briefing", "title": "Today''s Targets", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "my_work", "title": "My Pipeline", "position": {"x": 4, "y": 0, "w": 4, "h": 3}},
    {"type": "kpi", "title": "Sales KPIs", "position": {"x": 8, "y": 0, "w": 4, "h": 2}, "config": {"metrics": ["deals_closed", "revenue", "conversion_rate"]}},
    {"type": "mentions", "title": "Mentions", "position": {"x": 0, "y": 2, "w": 4, "h": 2}},
    {"type": "quicklinks", "title": "Sales Tools", "position": {"x": 8, "y": 2, "w": 4, "h": 2}, "is_pinned": true},
    {"type": "board_list", "title": "Pipelines", "position": {"x": 0, "y": 4, "w": 6, "h": 2}}
  ]
}'::jsonb,
'{
  "actions": [
    {"id": "quick-add", "enabled": true, "position": 0},
    {"id": "quicklinks", "enabled": true, "position": 1},
    {"id": "search", "enabled": true, "position": 2},
    {"id": "inbox", "enabled": true, "position": 3},
    {"id": "ai-copilot", "enabled": true, "position": 4}
  ],
  "collapsed": false
}'::jsonb,
'[
  {
    "name": "Sales Tools",
    "icon": "TrendingUpIcon",
    "color": "emerald",
    "position": 0,
    "links": [
      {"label": "Lead Forms", "url": "#/forms/leads", "emoji": "📝", "position": 0},
      {"label": "Pipeline Board", "url": "#/boards/pipeline", "emoji": "📊", "position": 1},
      {"label": "Proposals", "url": "#/proposals", "emoji": "📄", "position": 2},
      {"label": "Price Calculator", "url": "#/tools/pricing", "emoji": "💰", "position": 3}
    ]
  }
]'::jsonb,
TRUE),

-- Accounting Template
(NULL, 'accounting', 'Accounting', 'Financial operations, approvals, and reporting workflows', 'CalculatorIcon', 'amber',
'{
  "widgets": [
    {"type": "mission_briefing", "title": "Daily Checklist", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "my_work", "title": "Pending Approvals", "position": {"x": 4, "y": 0, "w": 4, "h": 3}},
    {"type": "kpi", "title": "Financial KPIs", "position": {"x": 8, "y": 0, "w": 4, "h": 2}, "config": {"metrics": ["pending_invoices", "outstanding_balance"]}},
    {"type": "quicklinks", "title": "Accounting Tools", "position": {"x": 0, "y": 2, "w": 4, "h": 2}, "is_pinned": true},
    {"type": "board_list", "title": "Workflows", "position": {"x": 8, "y": 2, "w": 4, "h": 2}},
    {"type": "recent_activity", "title": "Recent Activity", "position": {"x": 4, "y": 3, "w": 4, "h": 2}}
  ]
}'::jsonb,
'{
  "actions": [
    {"id": "quick-add", "enabled": true, "position": 0},
    {"id": "quicklinks", "enabled": true, "position": 1},
    {"id": "search", "enabled": true, "position": 2},
    {"id": "inbox", "enabled": true, "position": 3},
    {"id": "automations", "enabled": true, "position": 4}
  ],
  "collapsed": false
}'::jsonb,
'[
  {
    "name": "Accounting Tools",
    "icon": "CalculatorIcon",
    "color": "amber",
    "position": 0,
    "links": [
      {"label": "Invoice System", "url": "#/accounting/invoices", "emoji": "🧾", "position": 0},
      {"label": "Expense Reports", "url": "#/accounting/expenses", "emoji": "💳", "position": 1},
      {"label": "Payroll", "url": "#/accounting/payroll", "emoji": "💵", "position": 2},
      {"label": "Reports", "url": "#/accounting/reports", "emoji": "📈", "position": 3}
    ]
  }
]'::jsonb,
TRUE),

-- IT Template
(NULL, 'it', 'IT', 'Technical support, incident management, and DevOps workflows', 'ServerIcon', 'violet',
'{
  "widgets": [
    {"type": "mission_briefing", "title": "System Status", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "queue", "title": "Support Tickets", "position": {"x": 4, "y": 0, "w": 4, "h": 3}},
    {"type": "my_work", "title": "Assigned Issues", "position": {"x": 8, "y": 0, "w": 4, "h": 3}},
    {"type": "quicklinks", "title": "IT Tools", "position": {"x": 0, "y": 2, "w": 4, "h": 2}, "is_pinned": true},
    {"type": "integration_signals", "title": "System Health", "position": {"x": 0, "y": 4, "w": 6, "h": 2}},
    {"type": "board_list", "title": "Projects", "position": {"x": 6, "y": 4, "w": 6, "h": 2}}
  ]
}'::jsonb,
'{
  "actions": [
    {"id": "quick-add", "enabled": true, "position": 0},
    {"id": "quicklinks", "enabled": true, "position": 1},
    {"id": "search", "enabled": true, "position": 2},
    {"id": "inbox", "enabled": true, "position": 3},
    {"id": "automations", "enabled": true, "position": 4},
    {"id": "ai-copilot", "enabled": true, "position": 5}
  ],
  "collapsed": false
}'::jsonb,
'[
  {
    "name": "IT Tools",
    "icon": "ServerIcon",
    "color": "violet",
    "position": 0,
    "links": [
      {"label": "Supabase Dashboard", "url": "https://supabase.com/dashboard", "emoji": "⚡", "position": 0},
      {"label": "Vercel", "url": "https://vercel.com", "emoji": "▲", "position": 1},
      {"label": "GitHub", "url": "https://github.com", "emoji": "🐙", "position": 2},
      {"label": "Logs & Monitoring", "url": "#/monitoring", "emoji": "📊", "position": 3}
    ]
  },
  {
    "name": "DevOps",
    "icon": "TerminalIcon",
    "color": "cyan",
    "position": 1,
    "links": [
      {"label": "CI/CD Pipelines", "url": "#/devops/pipelines", "emoji": "🔄", "position": 0},
      {"label": "Infrastructure", "url": "#/devops/infra", "emoji": "🏗️", "position": 1}
    ]
  }
]'::jsonb,
TRUE),

-- Leadership Template
(NULL, 'leadership', 'Leadership', 'Executive overview, team management, and strategic workflows', 'CrownIcon', 'rose',
'{
  "widgets": [
    {"type": "mission_briefing", "title": "Executive Brief", "position": {"x": 0, "y": 0, "w": 6, "h": 2}},
    {"type": "kpi", "title": "Key Metrics", "position": {"x": 6, "y": 0, "w": 6, "h": 2}, "config": {"metrics": ["team_productivity", "revenue", "customer_satisfaction"]}},
    {"type": "team_workload", "title": "Team Workload", "position": {"x": 0, "y": 2, "w": 6, "h": 3}},
    {"type": "mentions", "title": "Mentions", "position": {"x": 6, "y": 2, "w": 3, "h": 2}},
    {"type": "quicklinks", "title": "Leadership Tools", "position": {"x": 9, "y": 2, "w": 3, "h": 2}, "is_pinned": true},
    {"type": "board_list", "title": "Strategic Initiatives", "position": {"x": 0, "y": 5, "w": 6, "h": 2}},
    {"type": "calendar_preview", "title": "Upcoming", "position": {"x": 6, "y": 4, "w": 6, "h": 3}}
  ]
}'::jsonb,
'{
  "actions": [
    {"id": "quick-add", "enabled": true, "position": 0},
    {"id": "quicklinks", "enabled": true, "position": 1},
    {"id": "search", "enabled": true, "position": 2},
    {"id": "inbox", "enabled": true, "position": 3},
    {"id": "ai-copilot", "enabled": true, "position": 4},
    {"id": "messages", "enabled": true, "position": 5}
  ],
  "collapsed": false
}'::jsonb,
'[
  {
    "name": "Leadership",
    "icon": "CrownIcon",
    "color": "rose",
    "position": 0,
    "links": [
      {"label": "Executive Dashboard", "url": "#/dashboard/executive", "emoji": "📊", "position": 0},
      {"label": "Team Performance", "url": "#/reports/team", "emoji": "👥", "position": 1},
      {"label": "Strategic Planning", "url": "#/strategy", "emoji": "🎯", "position": 2}
    ]
  },
  {
    "name": "Reports",
    "icon": "FileTextIcon",
    "color": "amber",
    "position": 1,
    "links": [
      {"label": "Weekly Reports", "url": "#/reports/weekly", "emoji": "📅", "position": 0},
      {"label": "Analytics", "url": "#/analytics", "emoji": "📈", "position": 1}
    ]
  }
]'::jsonb,
TRUE);

-- ============================================================================
-- GRANT EXECUTE ON FUNCTIONS
-- ============================================================================

GRANT EXECUTE ON FUNCTION is_workspace_admin(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_station_owner(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_workspace_from_station(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_galaxy_owner(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_workspace_from_galaxy(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION create_station_from_template(UUID, UUID, role_template_key) TO authenticated;
GRANT EXECUTE ON FUNCTION has_station_for_workspace(UUID, UUID) TO authenticated;




