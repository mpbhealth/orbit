-- Phase 2.4: Dashboards and KPIs
-- Workspace and board-level analytics dashboards with widgets

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE dashboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_default BOOLEAN DEFAULT false,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE dashboard_widgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dashboard_id UUID NOT NULL REFERENCES dashboards(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  -- types: 'items_by_status', 'items_by_assignee', 'overdue_count', 'throughput', 'aging', 'recent_activity'
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  -- config: { boardId?: string, statusColumnId?: string, dateRange?: string }
  position INTEGER NOT NULL DEFAULT 0,
  size TEXT DEFAULT 'medium',
  -- size: 'small' | 'medium' | 'large'
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_dashboards_workspace ON dashboards(workspace_id);
CREATE INDEX idx_dashboards_default ON dashboards(workspace_id, is_default) WHERE is_default = true;
CREATE INDEX idx_dashboard_widgets_dashboard ON dashboard_widgets(dashboard_id);
CREATE INDEX idx_dashboard_widgets_position ON dashboard_widgets(dashboard_id, position);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update updated_at on dashboards
CREATE TRIGGER update_dashboards_updated_at
  BEFORE UPDATE ON dashboards
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE dashboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE dashboard_widgets ENABLE ROW LEVEL SECURITY;

-- Workspace members can view dashboards
CREATE POLICY "Workspace members can view dashboards"
  ON dashboards FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

-- Only admins/owners can create dashboards
CREATE POLICY "Admins can create dashboards"
  ON dashboards FOR INSERT
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid())
    AND created_by = auth.uid()
  );

-- Only admins/owners can update dashboards
CREATE POLICY "Admins can update dashboards"
  ON dashboards FOR UPDATE
  USING (can_manage_workspace(workspace_id, auth.uid()))
  WITH CHECK (can_manage_workspace(workspace_id, auth.uid()));

-- Only admins/owners can delete dashboards
CREATE POLICY "Admins can delete dashboards"
  ON dashboards FOR DELETE
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- Workspace members can view widgets (via dashboard access)
CREATE POLICY "Workspace members can view widgets"
  ON dashboard_widgets FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM dashboards d
      WHERE d.id = dashboard_widgets.dashboard_id
      AND is_workspace_member(d.workspace_id, auth.uid())
    )
  );

-- Admins can manage widgets
CREATE POLICY "Admins can manage widgets"
  ON dashboard_widgets FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM dashboards d
      WHERE d.id = dashboard_widgets.dashboard_id
      AND can_manage_workspace(d.workspace_id, auth.uid())
    )
  );

-- ============================================================================
-- DEFAULT DASHBOARD FUNCTION
-- ============================================================================

/**
 * Create a default dashboard for a workspace with standard widgets
 */
CREATE OR REPLACE FUNCTION create_default_dashboard(p_workspace_id UUID, p_created_by UUID)
RETURNS UUID AS $$
DECLARE
  v_dashboard_id UUID;
BEGIN
  -- Create the dashboard
  INSERT INTO dashboards (workspace_id, name, is_default, created_by)
  VALUES (p_workspace_id, 'Overview', true, p_created_by)
  RETURNING id INTO v_dashboard_id;

  -- Add default widgets
  INSERT INTO dashboard_widgets (dashboard_id, type, config, position, size) VALUES
    (v_dashboard_id, 'overdue_count', '{}', 0, 'small'),
    (v_dashboard_id, 'items_by_status', '{}', 1, 'medium'),
    (v_dashboard_id, 'items_by_assignee', '{}', 2, 'medium'),
    (v_dashboard_id, 'recent_activity', '{}', 3, 'large');

  RETURN v_dashboard_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


