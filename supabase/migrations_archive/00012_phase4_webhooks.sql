-- Phase 4.1: Webhooks
-- Send data to external systems on events

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  events TEXT[] NOT NULL, -- ['item.created', 'item.updated', 'status.changed', etc.]
  secret TEXT, -- For HMAC signature verification
  is_enabled BOOLEAN DEFAULT true,
  headers JSONB DEFAULT '{}', -- Custom headers
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id UUID NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  payload JSONB NOT NULL,
  response_status INTEGER,
  response_body TEXT,
  error TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_webhooks_workspace ON webhooks(workspace_id);
CREATE INDEX idx_webhooks_enabled ON webhooks(workspace_id, is_enabled) WHERE is_enabled = true;
CREATE INDEX idx_webhook_logs_webhook ON webhook_logs(webhook_id);
CREATE INDEX idx_webhook_logs_created ON webhook_logs(created_at DESC);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_webhooks_updated_at
  BEFORE UPDATE ON webhooks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

-- Workspace admins/owners can manage webhooks
CREATE POLICY "Workspace admins can view webhooks"
  ON webhooks FOR SELECT
  USING (
    can_manage_workspace(workspace_id, auth.uid())
  );

CREATE POLICY "Workspace admins can create webhooks"
  ON webhooks FOR INSERT
  WITH CHECK (
    can_manage_workspace(workspace_id, auth.uid())
    AND created_by = auth.uid()
  );

CREATE POLICY "Workspace admins can update webhooks"
  ON webhooks FOR UPDATE
  USING (
    can_manage_workspace(workspace_id, auth.uid())
  );

CREATE POLICY "Workspace admins can delete webhooks"
  ON webhooks FOR DELETE
  USING (
    can_manage_workspace(workspace_id, auth.uid())
  );

-- Webhook logs inherit from webhook access
CREATE POLICY "Webhook logs viewable by admins"
  ON webhook_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM webhooks w
      WHERE w.id = webhook_logs.webhook_id
      AND can_manage_workspace(w.workspace_id, auth.uid())
    )
  );

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

/**
 * Get enabled webhooks for a workspace that subscribe to an event
 */
CREATE OR REPLACE FUNCTION get_webhooks_for_event(
  p_workspace_id UUID,
  p_event TEXT
)
RETURNS SETOF webhooks AS $$
  SELECT * FROM webhooks
  WHERE workspace_id = p_workspace_id
  AND is_enabled = true
  AND p_event = ANY(events);
$$ LANGUAGE sql STABLE;





