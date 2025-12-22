-- =============================================================================
-- MPB ORBIT UNIVERSE - Personal Starship Command Stations
-- The "Operating System" layer for MPB Health work
-- =============================================================================

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE station_role AS ENUM (
  'concierge',
  'sales',
  'accounting',
  'it',
  'leadership',
  'custom'
);

CREATE TYPE quicklink_visibility AS ENUM ('personal', 'team', 'workspace');
CREATE TYPE broadcast_priority AS ENUM ('info', 'warning', 'critical', 'celebration');
CREATE TYPE broadcast_status AS ENUM ('draft', 'active', 'expired', 'archived');
CREATE TYPE integration_level AS ENUM ('warp_link', 'read_connector', 'write_connector');

-- ============================================================================
-- USER STATIONS (Personal Command Stations)
-- ============================================================================

CREATE TABLE user_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Role-based template
  role_template station_role NOT NULL DEFAULT 'custom',
  
  -- Station configuration
  layout_config JSONB NOT NULL DEFAULT '{
    "zones": {
      "briefing": { "collapsed": false, "widgets": [] },
      "alerts": { "collapsed": false, "widgets": [] },
      "queues": { "collapsed": false, "widgets": [] },
      "myWork": { "collapsed": false, "widgets": [] }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  
  -- Mission briefing preferences
  briefing_config JSONB NOT NULL DEFAULT '{
    "showRisks": true,
    "showApprovals": true,
    "showWaitingOn": true,
    "showOverdue": true,
    "aiSummaryEnabled": true
  }'::jsonb,
  
  -- Last briefing generated
  last_briefing_at TIMESTAMPTZ,
  last_briefing_data JSONB,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(user_id, workspace_id)
);

-- ============================================================================
-- STATION WIDGETS (Configurable per-zone widgets)
-- ============================================================================

CREATE TABLE station_widgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES user_stations(id) ON DELETE CASCADE,
  
  -- Widget definition
  widget_type TEXT NOT NULL, -- 'task_list', 'ticket_queue', 'lead_inbox', 'kpi_card', etc.
  zone TEXT NOT NULL CHECK (zone IN ('briefing', 'alerts', 'queues', 'myWork', 'tools')),
  position INTEGER NOT NULL DEFAULT 0,
  
  -- Widget configuration
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  size TEXT NOT NULL DEFAULT 'medium' CHECK (size IN ('small', 'medium', 'large', 'full')),
  
  -- Visibility
  is_visible BOOLEAN DEFAULT true,
  collapsed BOOLEAN DEFAULT false,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- QUICKLINK GALAXIES (Collections of links)
-- ============================================================================

CREATE TABLE quicklink_galaxies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Ownership: personal (user_id) or shared (workspace_id)
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
  
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'folder', -- lucide icon name
  color TEXT DEFAULT 'cyan', -- cyan, violet, emerald, amber, rose
  
  -- Ordering
  position INTEGER NOT NULL DEFAULT 0,
  
  -- Visibility
  visibility quicklink_visibility NOT NULL DEFAULT 'personal',
  is_pinned BOOLEAN DEFAULT false,
  
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  -- Either user-owned or workspace-shared, not both null
  CONSTRAINT valid_galaxy_ownership CHECK (
    (user_id IS NOT NULL) OR (workspace_id IS NOT NULL)
  )
);

-- ============================================================================
-- QUICKLINKS (Planet tiles within galaxies)
-- ============================================================================

CREATE TABLE quicklinks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  galaxy_id UUID NOT NULL REFERENCES quicklink_galaxies(id) ON DELETE CASCADE,
  
  -- Link definition
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT,
  
  -- Visual
  icon TEXT, -- custom icon or null for favicon
  favicon_url TEXT, -- auto-fetched or custom
  color TEXT, -- override galaxy color
  
  -- Organization
  position INTEGER NOT NULL DEFAULT 0,
  is_pinned BOOLEAN DEFAULT false, -- pin to dock
  
  -- Badge (optional live count)
  badge_source TEXT, -- integration key for live badge
  badge_count INTEGER,
  badge_updated_at TIMESTAMPTZ,
  
  -- Access control (for role-restricted links)
  required_roles TEXT[] DEFAULT ARRAY[]::TEXT[],
  
  -- Usage tracking
  click_count INTEGER DEFAULT 0,
  last_clicked_at TIMESTAMPTZ,
  
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- BROADCASTS (Workspace-wide announcements)
-- ============================================================================

CREATE TABLE broadcasts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Content
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  priority broadcast_priority NOT NULL DEFAULT 'info',
  
  -- Targeting
  target_roles TEXT[] DEFAULT ARRAY[]::TEXT[], -- empty = all
  target_user_ids UUID[] DEFAULT ARRAY[]::UUID[], -- specific users
  
  -- Scheduling
  status broadcast_status NOT NULL DEFAULT 'draft',
  publish_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  
  -- Acknowledgement settings
  requires_acknowledgement BOOLEAN DEFAULT false,
  acknowledgement_deadline TIMESTAMPTZ,
  
  -- Attachments/links
  attachments JSONB DEFAULT '[]'::jsonb,
  action_url TEXT,
  action_label TEXT,
  
  -- Stats
  view_count INTEGER DEFAULT 0,
  acknowledgement_count INTEGER DEFAULT 0,
  
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- BROADCAST ACKNOWLEDGEMENTS
-- ============================================================================

CREATE TABLE broadcast_acknowledgements (
  broadcast_id UUID NOT NULL REFERENCES broadcasts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  PRIMARY KEY (broadcast_id, user_id)
);

-- ============================================================================
-- INTEGRATION CONNECTIONS (External system connections)
-- ============================================================================

CREATE TABLE integration_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Integration definition
  name TEXT NOT NULL,
  provider TEXT NOT NULL, -- 'zendesk', 'salesforce', 'quickbooks', etc.
  level integration_level NOT NULL DEFAULT 'warp_link',
  
  -- Configuration (never expose secrets to client)
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- Secrets stored encrypted, server-side only
  encrypted_credentials BYTEA,
  
  -- Status
  is_enabled BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  sync_status TEXT DEFAULT 'idle' CHECK (sync_status IN ('idle', 'syncing', 'success', 'error')),
  sync_error TEXT,
  
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INTEGRATION SIGNALS CACHE (Read-only data summaries)
-- ============================================================================

CREATE TABLE integration_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES integration_connections(id) ON DELETE CASCADE,
  
  -- Signal definition
  signal_type TEXT NOT NULL, -- 'ticket_counts', 'lead_counts', 'incidents', etc.
  
  -- Cached data (safe to expose to client)
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  
  -- Refresh tracking
  fetched_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  
  UNIQUE(connection_id, signal_type)
);

-- ============================================================================
-- ROLE TEMPLATES (Pre-built station configurations)
-- ============================================================================

CREATE TABLE role_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  role station_role NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  
  -- Default configuration
  default_layout JSONB NOT NULL,
  default_galaxies JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_widgets JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Template metadata
  icon TEXT NOT NULL DEFAULT 'user',
  color TEXT NOT NULL DEFAULT 'cyan',
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- ORBIT RITUALS (Shift checklists, standups, etc.)
-- ============================================================================

CREATE TABLE orbit_rituals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  name TEXT NOT NULL,
  description TEXT,
  ritual_type TEXT NOT NULL CHECK (ritual_type IN ('shift_start', 'shift_end', 'standup', 'weekly_review', 'custom')),
  
  -- Checklist items
  checklist_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Scheduling
  schedule JSONB, -- cron-like schedule
  
  -- Targeting
  target_roles TEXT[] DEFAULT ARRAY[]::TEXT[],
  
  is_enabled BOOLEAN DEFAULT true,
  
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- RITUAL COMPLETIONS
-- ============================================================================

CREATE TABLE ritual_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ritual_id UUID NOT NULL REFERENCES orbit_rituals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  completed_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  
  started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  completed_at TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Stations
CREATE INDEX idx_user_stations_user ON user_stations(user_id);
CREATE INDEX idx_user_stations_workspace ON user_stations(workspace_id);
CREATE INDEX idx_user_stations_role ON user_stations(role_template);

-- Station widgets
CREATE INDEX idx_station_widgets_station ON station_widgets(station_id);
CREATE INDEX idx_station_widgets_zone ON station_widgets(station_id, zone);

-- Galaxies
CREATE INDEX idx_quicklink_galaxies_user ON quicklink_galaxies(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_quicklink_galaxies_workspace ON quicklink_galaxies(workspace_id) WHERE workspace_id IS NOT NULL;
CREATE INDEX idx_quicklink_galaxies_visibility ON quicklink_galaxies(visibility);

-- Quicklinks
CREATE INDEX idx_quicklinks_galaxy ON quicklinks(galaxy_id);
CREATE INDEX idx_quicklinks_pinned ON quicklinks(galaxy_id) WHERE is_pinned = true;

-- Broadcasts
CREATE INDEX idx_broadcasts_workspace ON broadcasts(workspace_id);
CREATE INDEX idx_broadcasts_status ON broadcasts(workspace_id, status);
CREATE INDEX idx_broadcasts_active ON broadcasts(workspace_id, status, publish_at, expires_at) 
  WHERE status = 'active';

-- Broadcast acknowledgements
CREATE INDEX idx_broadcast_acks_user ON broadcast_acknowledgements(user_id);

-- Integration connections
CREATE INDEX idx_integration_connections_workspace ON integration_connections(workspace_id);
CREATE INDEX idx_integration_connections_provider ON integration_connections(provider);

-- Integration signals
CREATE INDEX idx_integration_signals_connection ON integration_signals(connection_id);
CREATE INDEX idx_integration_signals_type ON integration_signals(signal_type);

-- Rituals
CREATE INDEX idx_orbit_rituals_workspace ON orbit_rituals(workspace_id);
CREATE INDEX idx_orbit_rituals_type ON orbit_rituals(ritual_type);

-- Ritual completions
CREATE INDEX idx_ritual_completions_ritual ON ritual_completions(ritual_id);
CREATE INDEX idx_ritual_completions_user ON ritual_completions(user_id);
CREATE INDEX idx_ritual_completions_date ON ritual_completions(created_at DESC);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_user_stations_updated_at
  BEFORE UPDATE ON user_stations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_station_widgets_updated_at
  BEFORE UPDATE ON station_widgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_quicklink_galaxies_updated_at
  BEFORE UPDATE ON quicklink_galaxies
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_quicklinks_updated_at
  BEFORE UPDATE ON quicklinks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_broadcasts_updated_at
  BEFORE UPDATE ON broadcasts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_integration_connections_updated_at
  BEFORE UPDATE ON integration_connections
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_role_templates_updated_at
  BEFORE UPDATE ON role_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orbit_rituals_updated_at
  BEFORE UPDATE ON orbit_rituals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- FUNCTIONS
-- ============================================================================

-- Get or create station for user
CREATE OR REPLACE FUNCTION get_or_create_station(p_user_id UUID, p_workspace_id UUID, p_role station_role DEFAULT 'custom')
RETURNS UUID AS $$
DECLARE
  v_station_id UUID;
BEGIN
  -- Try to find existing station
  SELECT id INTO v_station_id
  FROM user_stations
  WHERE user_id = p_user_id AND workspace_id = p_workspace_id;
  
  IF v_station_id IS NULL THEN
    -- Create new station with role template defaults
    INSERT INTO user_stations (user_id, workspace_id, role_template)
    VALUES (p_user_id, p_workspace_id, p_role)
    RETURNING id INTO v_station_id;
    
    -- Apply role template if not custom
    IF p_role != 'custom' THEN
      PERFORM apply_role_template(v_station_id, p_role);
    END IF;
  END IF;
  
  RETURN v_station_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Apply role template to station
CREATE OR REPLACE FUNCTION apply_role_template(p_station_id UUID, p_role station_role)
RETURNS void AS $$
DECLARE
  v_template RECORD;
  v_user_id UUID;
  v_workspace_id UUID;
  v_galaxy_id UUID;
  v_galaxy JSONB;
  v_widget JSONB;
BEGIN
  -- Get template
  SELECT * INTO v_template FROM role_templates WHERE role = p_role;
  
  IF v_template IS NULL THEN
    RETURN;
  END IF;
  
  -- Get station info
  SELECT user_id, workspace_id INTO v_user_id, v_workspace_id
  FROM user_stations WHERE id = p_station_id;
  
  -- Update station layout
  UPDATE user_stations
  SET layout_config = v_template.default_layout,
      role_template = p_role
  WHERE id = p_station_id;
  
  -- Create default galaxies
  FOR v_galaxy IN SELECT * FROM jsonb_array_elements(v_template.default_galaxies)
  LOOP
    INSERT INTO quicklink_galaxies (user_id, workspace_id, name, description, icon, color, visibility, created_by)
    VALUES (
      v_user_id,
      NULL,
      v_galaxy->>'name',
      v_galaxy->>'description',
      COALESCE(v_galaxy->>'icon', 'folder'),
      COALESCE(v_galaxy->>'color', 'cyan'),
      'personal',
      v_user_id
    )
    RETURNING id INTO v_galaxy_id;
    
    -- Create default links for galaxy
    IF v_galaxy->'links' IS NOT NULL THEN
      INSERT INTO quicklinks (galaxy_id, label, url, icon, position, created_by)
      SELECT 
        v_galaxy_id,
        link->>'label',
        link->>'url',
        link->>'icon',
        (link->>'position')::int,
        v_user_id
      FROM jsonb_array_elements(v_galaxy->'links') AS link;
    END IF;
  END LOOP;
  
  -- Create default widgets
  FOR v_widget IN SELECT * FROM jsonb_array_elements(v_template.default_widgets)
  LOOP
    INSERT INTO station_widgets (station_id, widget_type, zone, position, config, size)
    VALUES (
      p_station_id,
      v_widget->>'widget_type',
      v_widget->>'zone',
      COALESCE((v_widget->>'position')::int, 0),
      COALESCE(v_widget->'config', '{}'::jsonb),
      COALESCE(v_widget->>'size', 'medium')
    );
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Increment quicklink click count
CREATE OR REPLACE FUNCTION track_quicklink_click(p_link_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE quicklinks
  SET click_count = click_count + 1,
      last_clicked_at = NOW()
  WHERE id = p_link_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Acknowledge broadcast
CREATE OR REPLACE FUNCTION acknowledge_broadcast(p_broadcast_id UUID, p_user_id UUID)
RETURNS void AS $$
BEGIN
  INSERT INTO broadcast_acknowledgements (broadcast_id, user_id)
  VALUES (p_broadcast_id, p_user_id)
  ON CONFLICT (broadcast_id, user_id) DO NOTHING;
  
  UPDATE broadcasts
  SET acknowledgement_count = acknowledgement_count + 1
  WHERE id = p_broadcast_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE user_stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE station_widgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE quicklink_galaxies ENABLE ROW LEVEL SECURITY;
ALTER TABLE quicklinks ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE broadcast_acknowledgements ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE orbit_rituals ENABLE ROW LEVEL SECURITY;
ALTER TABLE ritual_completions ENABLE ROW LEVEL SECURITY;

-- User Stations: Users can manage their own stations
CREATE POLICY "Users can view own stations"
  ON user_stations FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own stations"
  ON user_stations FOR INSERT
  WITH CHECK (user_id = auth.uid() AND is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Users can update own stations"
  ON user_stations FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own stations"
  ON user_stations FOR DELETE
  USING (user_id = auth.uid());

-- Station Widgets: Users can manage widgets on their stations
CREATE POLICY "Users can manage own station widgets"
  ON station_widgets FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM user_stations
      WHERE user_stations.id = station_widgets.station_id
      AND user_stations.user_id = auth.uid()
    )
  );

-- Quicklink Galaxies: Users can see their own + workspace shared
CREATE POLICY "Users can view own and shared galaxies"
  ON quicklink_galaxies FOR SELECT
  USING (
    user_id = auth.uid() OR
    (workspace_id IS NOT NULL AND is_workspace_member(workspace_id, auth.uid()) AND visibility != 'personal')
  );

CREATE POLICY "Users can insert own galaxies"
  ON quicklink_galaxies FOR INSERT
  WITH CHECK (
    created_by = auth.uid() AND
    (user_id = auth.uid() OR (workspace_id IS NOT NULL AND can_manage_workspace(workspace_id, auth.uid())))
  );

CREATE POLICY "Users can update own galaxies or manage workspace galaxies"
  ON quicklink_galaxies FOR UPDATE
  USING (
    user_id = auth.uid() OR
    (workspace_id IS NOT NULL AND can_manage_workspace(workspace_id, auth.uid()))
  );

CREATE POLICY "Users can delete own galaxies"
  ON quicklink_galaxies FOR DELETE
  USING (user_id = auth.uid());

-- Quicklinks: Follow galaxy access
CREATE POLICY "Users can view quicklinks in accessible galaxies"
  ON quicklinks FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM quicklink_galaxies g
      WHERE g.id = quicklinks.galaxy_id
      AND (
        g.user_id = auth.uid() OR
        (g.workspace_id IS NOT NULL AND is_workspace_member(g.workspace_id, auth.uid()) AND g.visibility != 'personal')
      )
    )
  );

CREATE POLICY "Users can manage quicklinks in own galaxies"
  ON quicklinks FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM quicklink_galaxies g
      WHERE g.id = quicklinks.galaxy_id
      AND (
        g.user_id = auth.uid() OR
        (g.workspace_id IS NOT NULL AND can_manage_workspace(g.workspace_id, auth.uid()))
      )
    )
  );

-- Broadcasts: Workspace members can view, admins can manage
CREATE POLICY "Workspace members can view active broadcasts"
  ON broadcasts FOR SELECT
  USING (
    is_workspace_member(workspace_id, auth.uid()) AND
    (status = 'active' OR created_by = auth.uid() OR can_manage_workspace(workspace_id, auth.uid()))
  );

CREATE POLICY "Workspace admins can manage broadcasts"
  ON broadcasts FOR ALL
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- Broadcast Acknowledgements
CREATE POLICY "Users can acknowledge broadcasts"
  ON broadcast_acknowledgements FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can view own acknowledgements"
  ON broadcast_acknowledgements FOR SELECT
  USING (user_id = auth.uid());

-- Integration Connections: Admins only (sensitive)
CREATE POLICY "Workspace admins can manage integrations"
  ON integration_connections FOR ALL
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- Integration Signals: Workspace members can view
CREATE POLICY "Workspace members can view integration signals"
  ON integration_signals FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM integration_connections ic
      WHERE ic.id = integration_signals.connection_id
      AND is_workspace_member(ic.workspace_id, auth.uid())
    )
  );

-- Role Templates: Public read
CREATE POLICY "Anyone can view role templates"
  ON role_templates FOR SELECT
  USING (true);

-- Orbit Rituals
CREATE POLICY "Workspace members can view rituals"
  ON orbit_rituals FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can manage rituals"
  ON orbit_rituals FOR ALL
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- Ritual Completions
CREATE POLICY "Users can manage own ritual completions"
  ON ritual_completions FOR ALL
  USING (user_id = auth.uid());

CREATE POLICY "Workspace admins can view all completions"
  ON ritual_completions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orbit_rituals r
      WHERE r.id = ritual_completions.ritual_id
      AND can_manage_workspace(r.workspace_id, auth.uid())
    )
  );

-- ============================================================================
-- SEED ROLE TEMPLATES
-- ============================================================================

INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets) VALUES
(
  'concierge',
  'Concierge Station',
  'Member support and service excellence',
  'headphones',
  'cyan',
  '{
    "zones": {
      "briefing": { "collapsed": false, "title": "Today''s Service Queue" },
      "alerts": { "collapsed": false, "title": "Priority Alerts" },
      "queues": { "collapsed": false, "title": "Member Tickets" },
      "myWork": { "collapsed": false, "title": "My Tasks" }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Member Tools",
      "description": "Core concierge tools",
      "icon": "users",
      "color": "cyan",
      "links": [
        { "label": "Member Portal", "url": "#", "icon": "user-circle", "position": 0 },
        { "label": "Ticket System", "url": "#", "icon": "ticket", "position": 1 },
        { "label": "Knowledge Base", "url": "#", "icon": "book-open", "position": 2 }
      ]
    },
    {
      "name": "Call Scripts",
      "description": "Quick reference scripts",
      "icon": "file-text",
      "color": "emerald",
      "links": []
    }
  ]'::jsonb,
  '[
    { "widget_type": "ticket_queue", "zone": "queues", "position": 0, "size": "large", "config": { "title": "Open Tickets" } },
    { "widget_type": "task_list", "zone": "myWork", "position": 0, "size": "medium", "config": { "filter": "today" } },
    { "widget_type": "sla_timer", "zone": "alerts", "position": 0, "size": "small", "config": {} }
  ]'::jsonb
),
(
  'sales',
  'Sales Station', 
  'Lead management and pipeline tracking',
  'trending-up',
  'emerald',
  '{
    "zones": {
      "briefing": { "collapsed": false, "title": "Sales Dashboard" },
      "alerts": { "collapsed": false, "title": "Hot Leads" },
      "queues": { "collapsed": false, "title": "Lead Inbox" },
      "myWork": { "collapsed": false, "title": "Follow-ups" }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Sales Tools",
      "description": "Core sales applications",
      "icon": "briefcase",
      "color": "emerald",
      "links": [
        { "label": "CRM", "url": "#", "icon": "users", "position": 0 },
        { "label": "Quoting Tool", "url": "#", "icon": "calculator", "position": 1 },
        { "label": "Plan Comparisons", "url": "#", "icon": "table", "position": 2 }
      ]
    }
  ]'::jsonb,
  '[
    { "widget_type": "lead_inbox", "zone": "queues", "position": 0, "size": "large", "config": {} },
    { "widget_type": "pipeline_summary", "zone": "briefing", "position": 0, "size": "medium", "config": {} },
    { "widget_type": "task_list", "zone": "myWork", "position": 0, "size": "medium", "config": { "filter": "follow_ups" } }
  ]'::jsonb
),
(
  'accounting',
  'Accounting Station',
  'Financial operations and approvals',
  'calculator',
  'amber',
  '{
    "zones": {
      "briefing": { "collapsed": false, "title": "Financial Overview" },
      "alerts": { "collapsed": false, "title": "Exceptions" },
      "queues": { "collapsed": false, "title": "Approvals Queue" },
      "myWork": { "collapsed": false, "title": "My Tasks" }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Financial Tools",
      "description": "Accounting applications",
      "icon": "wallet",
      "color": "amber",
      "links": [
        { "label": "Billing Portal", "url": "#", "icon": "credit-card", "position": 0 },
        { "label": "Expense Reports", "url": "#", "icon": "receipt", "position": 1 },
        { "label": "Reconciliation", "url": "#", "icon": "check-circle", "position": 2 }
      ]
    }
  ]'::jsonb,
  '[
    { "widget_type": "approval_queue", "zone": "queues", "position": 0, "size": "large", "config": {} },
    { "widget_type": "exception_alerts", "zone": "alerts", "position": 0, "size": "medium", "config": {} },
    { "widget_type": "task_list", "zone": "myWork", "position": 0, "size": "medium", "config": {} }
  ]'::jsonb
),
(
  'it',
  'IT Station',
  'Technical operations and incident management',
  'server',
  'violet',
  '{
    "zones": {
      "briefing": { "collapsed": false, "title": "System Status" },
      "alerts": { "collapsed": false, "title": "Incidents" },
      "queues": { "collapsed": false, "title": "Support Queue" },
      "myWork": { "collapsed": false, "title": "My Tasks" }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "DevOps",
      "description": "Development and operations",
      "icon": "terminal",
      "color": "violet",
      "links": [
        { "label": "Supabase", "url": "#", "icon": "database", "position": 0 },
        { "label": "Monitoring", "url": "#", "icon": "activity", "position": 1 },
        { "label": "Logs", "url": "#", "icon": "file-text", "position": 2 }
      ]
    },
    {
      "name": "Support Tools",
      "description": "IT support applications",
      "icon": "headphones",
      "color": "cyan",
      "links": []
    }
  ]'::jsonb,
  '[
    { "widget_type": "incident_feed", "zone": "alerts", "position": 0, "size": "medium", "config": {} },
    { "widget_type": "ticket_queue", "zone": "queues", "position": 0, "size": "large", "config": { "type": "it_support" } },
    { "widget_type": "system_health", "zone": "briefing", "position": 0, "size": "medium", "config": {} }
  ]'::jsonb
),
(
  'leadership',
  'Leadership Station',
  'Strategic oversight and team management',
  'crown',
  'rose',
  '{
    "zones": {
      "briefing": { "collapsed": false, "title": "Command Center" },
      "alerts": { "collapsed": false, "title": "Escalations" },
      "queues": { "collapsed": false, "title": "Team Health" },
      "myWork": { "collapsed": false, "title": "Approvals" }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Reports",
      "description": "Analytics and reporting",
      "icon": "bar-chart",
      "color": "rose",
      "links": [
        { "label": "KPI Dashboard", "url": "#", "icon": "trending-up", "position": 0 },
        { "label": "Team Reports", "url": "#", "icon": "users", "position": 1 },
        { "label": "Analytics", "url": "#", "icon": "pie-chart", "position": 2 }
      ]
    }
  ]'::jsonb,
  '[
    { "widget_type": "kpi_dashboard", "zone": "briefing", "position": 0, "size": "large", "config": {} },
    { "widget_type": "team_workload", "zone": "queues", "position": 0, "size": "medium", "config": {} },
    { "widget_type": "approval_queue", "zone": "myWork", "position": 0, "size": "medium", "config": {} },
    { "widget_type": "broadcast_console", "zone": "alerts", "position": 0, "size": "medium", "config": {} }
  ]'::jsonb
),
(
  'custom',
  'Custom Station',
  'Build your own command station',
  'settings',
  'cyan',
  '{
    "zones": {
      "briefing": { "collapsed": false, "title": "Mission Briefing" },
      "alerts": { "collapsed": false, "title": "Alerts & Mentions" },
      "queues": { "collapsed": false, "title": "Queues" },
      "myWork": { "collapsed": false, "title": "My Work" }
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[]'::jsonb,
  '[
    { "widget_type": "task_list", "zone": "myWork", "position": 0, "size": "large", "config": { "filter": "assigned_to_me" } }
  ]'::jsonb
);

