-- Phase 2.3: Automations
-- Rules engine with triggers, conditions, and actions

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE automation_status AS ENUM ('pending', 'running', 'success', 'failed');

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  board_id UUID REFERENCES boards(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_enabled BOOLEAN DEFAULT true,
  trigger JSONB NOT NULL,
  -- trigger structure:
  -- {
  --   "type": "status_change" | "due_approaching" | "item_created" | "assignee_changed",
  --   "config": { "fromStatus": "...", "toStatus": "...", "daysBeforeDue": 1 }
  -- }
  conditions JSONB DEFAULT '[]'::jsonb,
  -- conditions: [{ "columnId": "...", "operator": "equals", "value": "..." }]
  actions JSONB NOT NULL,
  -- actions: [{ "type": "assign_user" | "set_due_date" | "post_comment" | "notify" | "move_group" | "set_column", "config": {} }]
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE automation_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id UUID NOT NULL REFERENCES automation_rules(id) ON DELETE CASCADE,
  item_id UUID REFERENCES board_items(id) ON DELETE SET NULL,
  status automation_status NOT NULL DEFAULT 'pending',
  started_at TIMESTAMPTZ DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  error JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_automation_rules_workspace ON automation_rules(workspace_id);
CREATE INDEX idx_automation_rules_board ON automation_rules(board_id);
CREATE INDEX idx_automation_rules_enabled ON automation_rules(workspace_id, is_enabled) WHERE is_enabled = true;
CREATE INDEX idx_automation_runs_rule ON automation_runs(rule_id);
CREATE INDEX idx_automation_runs_status ON automation_runs(status) WHERE status = 'pending';
CREATE INDEX idx_automation_runs_recent ON automation_runs(created_at DESC);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update updated_at on automation_rules
CREATE TRIGGER update_automation_rules_updated_at
  BEFORE UPDATE ON automation_rules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_runs ENABLE ROW LEVEL SECURITY;

-- Workspace members can view automation rules
CREATE POLICY "Workspace members can view rules"
  ON automation_rules FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

-- Only admins/owners can create rules
CREATE POLICY "Admins can create rules"
  ON automation_rules FOR INSERT
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid())
    AND created_by = auth.uid()
  );

-- Only admins/owners can update rules
CREATE POLICY "Admins can update rules"
  ON automation_rules FOR UPDATE
  USING (can_manage_workspace(workspace_id, auth.uid()))
  WITH CHECK (can_manage_workspace(workspace_id, auth.uid()));

-- Only admins/owners can delete rules
CREATE POLICY "Admins can delete rules"
  ON automation_rules FOR DELETE
  USING (can_manage_workspace(workspace_id, auth.uid()));

-- Workspace members can view automation runs
CREATE POLICY "Workspace members can view runs"
  ON automation_runs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM automation_rules ar
      WHERE ar.id = automation_runs.rule_id
      AND is_workspace_member(ar.workspace_id, auth.uid())
    )
  );

-- Only the system (via service role) can insert/update runs
-- Application uses admin client for this


