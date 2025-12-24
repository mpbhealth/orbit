-- ============================================================================
-- MPB Orbit - Audit Logs Table
-- For tracking admin actions and security-sensitive operations
-- ============================================================================

-- Create audit_logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Action performed
  action TEXT NOT NULL,
  
  -- User who performed the action
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  -- Workspace context (if applicable)
  workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
  
  -- Target entity
  entity_type TEXT,
  entity_id UUID,
  
  -- Additional metadata (JSON)
  metadata JSONB DEFAULT '{}',
  
  -- Request context
  ip_address INET,
  user_agent TEXT,
  
  -- Timestamp
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Index for querying by user
CREATE INDEX IF NOT EXISTS idx_audit_logs_user 
  ON audit_logs(user_id, created_at DESC);

-- Index for querying by workspace
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace 
  ON audit_logs(workspace_id, created_at DESC);

-- Index for querying by action type
CREATE INDEX IF NOT EXISTS idx_audit_logs_action 
  ON audit_logs(action, created_at DESC);

-- Index for querying by entity
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity 
  ON audit_logs(entity_type, entity_id, created_at DESC);

-- Composite index for common queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_recent 
  ON audit_logs(created_at DESC);

-- RLS: Only super admins can read audit logs
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Super admins can read all audit logs
CREATE POLICY "Super admins can read audit logs"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (is_super_admin(auth.uid()));

-- Service role can insert (for server-side logging)
CREATE POLICY "Service role can insert audit logs"
  ON audit_logs FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Users can see their own actions
CREATE POLICY "Users can see own actions"
  ON audit_logs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- Grant permissions
GRANT SELECT ON audit_logs TO authenticated;
GRANT INSERT ON audit_logs TO service_role;

-- Comment
COMMENT ON TABLE audit_logs IS 'Audit trail for admin actions and security-sensitive operations';

