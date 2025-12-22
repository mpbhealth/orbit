-- =============================================================================
-- ORBIT CONNECT - MPB Systems Tie-In Architecture
-- Level 1: Warp Links + Role Toolpacks
-- Level 2: Live Signals (Badges + Queues)
-- Level 3: Write-back Automations (future)
-- =============================================================================

-- ============================================================================
-- TOOLS REGISTRY (Workspace-level tool definitions)
-- ============================================================================

CREATE TABLE orbit_tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Tool identity
  key TEXT NOT NULL,  -- e.g., 'mpb_site_admin', 'support_tickets', 'concierge_portal'
  name TEXT NOT NULL,
  description TEXT,
  
  -- Links
  default_url TEXT NOT NULL,
  icon_url TEXT,
  emoji TEXT DEFAULT '🔗',
  color TEXT DEFAULT 'cyan',
  
  -- Categorization
  category TEXT NOT NULL CHECK (category IN (
    'sales', 'concierge', 'support', 'accounting', 'it', 'leadership', 'hr', 'general'
  )),
  
  -- Role targeting
  target_roles TEXT[] DEFAULT ARRAY[]::TEXT[],  -- empty = all roles
  
  -- Signal mapping (for badge integration)
  signal_key TEXT,  -- maps to orbit_signal_cache.signal_key
  
  -- Ordering
  position INTEGER DEFAULT 0,
  is_pinned_default BOOLEAN DEFAULT false,
  
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(workspace_id, key)
);

-- ============================================================================
-- INTEGRATION SOURCES (Connections to MPB systems)
-- ============================================================================

CREATE TABLE orbit_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  -- Integration identity
  key TEXT NOT NULL,  -- e.g., 'support', 'leads', 'concierge', 'accounting', 'it'
  name TEXT NOT NULL,
  description TEXT,
  
  -- Connection type
  type TEXT NOT NULL CHECK (type IN ('signals_pull', 'webhooks_push', 'both')),
  
  -- Endpoints (for pull-based)
  base_url TEXT,
  signals_endpoint TEXT,  -- relative to base_url or absolute
  
  -- Status
  is_enabled BOOLEAN DEFAULT false,
  last_sync_at TIMESTAMPTZ,
  last_sync_status TEXT CHECK (last_sync_status IN ('success', 'error', 'pending')),
  last_sync_error TEXT,
  
  -- Refresh settings
  refresh_interval_seconds INTEGER DEFAULT 60,
  
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(workspace_id, key)
);

-- ============================================================================
-- INTEGRATION SECRETS (Server-side only, never exposed to client)
-- ============================================================================

CREATE TABLE orbit_integration_secrets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id UUID NOT NULL REFERENCES orbit_integrations(id) ON DELETE CASCADE,
  
  secret_name TEXT NOT NULL,  -- e.g., 'HMAC_SHARED_SECRET', 'API_TOKEN', 'BEARER_TOKEN'
  secret_value TEXT NOT NULL, -- TODO: Move to Vault/encrypted storage in production
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(integration_id, secret_name)
);

-- ============================================================================
-- SIGNALS CACHE (Cached data from integrations)
-- ============================================================================

CREATE TABLE orbit_signal_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  integration_key TEXT NOT NULL,
  signal_key TEXT NOT NULL,  -- e.g., 'tickets_open', 'tickets_sla_risk', 'leads_new'
  
  -- Signal data
  value INTEGER,  -- primary numeric value (for badges)
  payload JSONB DEFAULT '{}'::jsonb,  -- full signal data
  href TEXT,  -- deep link for click-through
  label TEXT,  -- display label
  
  -- Metadata
  severity TEXT CHECK (severity IN ('info', 'warning', 'critical')),
  
  -- Caching
  refreshed_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  ttl_seconds INTEGER DEFAULT 60,
  expires_at TIMESTAMPTZ,  -- Computed by trigger
  
  UNIQUE(workspace_id, integration_key, signal_key)
);

-- Trigger to compute expires_at on insert/update
CREATE OR REPLACE FUNCTION compute_signal_expires_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.expires_at := NEW.refreshed_at + (NEW.ttl_seconds || ' seconds')::INTERVAL;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_signal_expires_at
  BEFORE INSERT OR UPDATE ON orbit_signal_cache
  FOR EACH ROW EXECUTE FUNCTION compute_signal_expires_at();

-- ============================================================================
-- WEBHOOK EVENTS LOG (Audit trail for incoming webhooks)
-- ============================================================================

CREATE TABLE orbit_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  integration_key TEXT NOT NULL,
  event_type TEXT NOT NULL,  -- e.g., 'ticket.created', 'lead.assigned', 'incident.opened'
  
  -- Event data
  event_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_id TEXT,  -- external system's ID for the event
  
  -- Processing
  received_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  processed_at TIMESTAMPTZ,
  status TEXT DEFAULT 'received' CHECK (status IN ('received', 'processing', 'processed', 'failed')),
  error_message TEXT,
  
  -- Request metadata
  request_headers JSONB,
  request_ip TEXT
);

-- ============================================================================
-- TOOL CATEGORIES (For organizing tools in galaxies)
-- ============================================================================

CREATE TABLE orbit_tool_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'folder',
  color TEXT DEFAULT 'cyan',
  position INTEGER DEFAULT 0,
  
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  
  UNIQUE(workspace_id, key)
);

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Tools
CREATE INDEX idx_orbit_tools_workspace ON orbit_tools(workspace_id);
CREATE INDEX idx_orbit_tools_category ON orbit_tools(workspace_id, category);
CREATE INDEX idx_orbit_tools_signal_key ON orbit_tools(signal_key) WHERE signal_key IS NOT NULL;

-- Integrations
CREATE INDEX idx_orbit_integrations_workspace ON orbit_integrations(workspace_id);
CREATE INDEX idx_orbit_integrations_enabled ON orbit_integrations(workspace_id, is_enabled) WHERE is_enabled = true;

-- Secrets (integration_id is already indexed via FK)
CREATE INDEX idx_orbit_integration_secrets_name ON orbit_integration_secrets(integration_id, secret_name);

-- Signal cache
CREATE INDEX idx_orbit_signal_cache_workspace ON orbit_signal_cache(workspace_id);
CREATE INDEX idx_orbit_signal_cache_integration ON orbit_signal_cache(workspace_id, integration_key);
CREATE INDEX idx_orbit_signal_cache_signal ON orbit_signal_cache(workspace_id, signal_key);
CREATE INDEX idx_orbit_signal_cache_expires ON orbit_signal_cache(expires_at);

-- Webhook events
CREATE INDEX idx_orbit_webhook_events_workspace ON orbit_webhook_events(workspace_id);
CREATE INDEX idx_orbit_webhook_events_integration ON orbit_webhook_events(integration_key);
CREATE INDEX idx_orbit_webhook_events_status ON orbit_webhook_events(status);
CREATE INDEX idx_orbit_webhook_events_received ON orbit_webhook_events(received_at DESC);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_orbit_tools_updated_at
  BEFORE UPDATE ON orbit_tools
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orbit_integrations_updated_at
  BEFORE UPDATE ON orbit_integrations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orbit_integration_secrets_updated_at
  BEFORE UPDATE ON orbit_integration_secrets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orbit_tool_categories_updated_at
  BEFORE UPDATE ON orbit_tool_categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Check if user is workspace admin (owner or admin role)
CREATE OR REPLACE FUNCTION is_workspace_admin(ws_id UUID, uid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM workspace_memberships
    WHERE workspace_id = ws_id
    AND user_id = uid
    AND role IN ('owner', 'admin')
    AND status = 'active'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get signal value for a tool (badge)
CREATE OR REPLACE FUNCTION get_tool_signal_value(ws_id UUID, tool_signal_key TEXT)
RETURNS INTEGER AS $$
DECLARE
  v_value INTEGER;
BEGIN
  SELECT value INTO v_value
  FROM orbit_signal_cache
  WHERE workspace_id = ws_id
  AND signal_key = tool_signal_key
  AND expires_at > NOW();
  
  RETURN COALESCE(v_value, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Upsert signal cache
CREATE OR REPLACE FUNCTION upsert_signal_cache(
  p_workspace_id UUID,
  p_integration_key TEXT,
  p_signal_key TEXT,
  p_value INTEGER,
  p_payload JSONB DEFAULT '{}'::jsonb,
  p_href TEXT DEFAULT NULL,
  p_label TEXT DEFAULT NULL,
  p_severity TEXT DEFAULT 'info',
  p_ttl_seconds INTEGER DEFAULT 60
)
RETURNS UUID AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO orbit_signal_cache (
    workspace_id, integration_key, signal_key, value, payload, href, label, severity, ttl_seconds, refreshed_at
  )
  VALUES (
    p_workspace_id, p_integration_key, p_signal_key, p_value, p_payload, p_href, p_label, p_severity, p_ttl_seconds, NOW()
  )
  ON CONFLICT (workspace_id, integration_key, signal_key)
  DO UPDATE SET
    value = EXCLUDED.value,
    payload = EXCLUDED.payload,
    href = EXCLUDED.href,
    label = EXCLUDED.label,
    severity = EXCLUDED.severity,
    ttl_seconds = EXCLUDED.ttl_seconds,
    refreshed_at = NOW()
  RETURNING id INTO v_id;
  
  RETURN v_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE orbit_tools ENABLE ROW LEVEL SECURITY;
ALTER TABLE orbit_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE orbit_integration_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE orbit_signal_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE orbit_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE orbit_tool_categories ENABLE ROW LEVEL SECURITY;

-- Tools: Members can read, admins can manage
CREATE POLICY "Workspace members can view tools"
  ON orbit_tools FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can manage tools"
  ON orbit_tools FOR ALL
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Integrations: Admins only (sensitive connection info)
CREATE POLICY "Workspace admins can manage integrations"
  ON orbit_integrations FOR ALL
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Integration Secrets: Admins only, very restricted
-- Note: In production, secrets should not be selectable at all from client
CREATE POLICY "Workspace admins can manage integration secrets"
  ON orbit_integration_secrets FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM orbit_integrations oi
      WHERE oi.id = orbit_integration_secrets.integration_id
      AND is_workspace_admin(oi.workspace_id, auth.uid())
    )
  );

-- Signal Cache: Members can read (for badges), system updates
CREATE POLICY "Workspace members can view signal cache"
  ON orbit_signal_cache FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can manage signal cache"
  ON orbit_signal_cache FOR ALL
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- Webhook Events: Admins only (audit trail)
CREATE POLICY "Workspace admins can view webhook events"
  ON orbit_webhook_events FOR SELECT
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- For server-side insert (webhooks don't use RLS context)
CREATE POLICY "System can insert webhook events"
  ON orbit_webhook_events FOR INSERT
  WITH CHECK (true);  -- Webhook handler validates before insert

-- Tool Categories: Members can read, admins can manage
CREATE POLICY "Workspace members can view tool categories"
  ON orbit_tool_categories FOR SELECT
  USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can manage tool categories"
  ON orbit_tool_categories FOR ALL
  USING (is_workspace_admin(workspace_id, auth.uid()));

-- ============================================================================
-- SEED DEFAULT TOOL CATEGORIES
-- ============================================================================

-- Function to seed default categories and tools for a workspace
CREATE OR REPLACE FUNCTION seed_workspace_tools(ws_id UUID, creator_id UUID)
RETURNS void AS $$
BEGIN
  -- Insert default categories
  INSERT INTO orbit_tool_categories (workspace_id, key, name, icon, color, position) VALUES
    (ws_id, 'sales', 'Sales', '💼', 'emerald', 1),
    (ws_id, 'concierge', 'Concierge', '🎧', 'cyan', 2),
    (ws_id, 'support', 'Support', '🎫', 'violet', 3),
    (ws_id, 'accounting', 'Accounting', '💰', 'amber', 4),
    (ws_id, 'it', 'IT & DevOps', '🖥️', 'violet', 5),
    (ws_id, 'leadership', 'Leadership', '👑', 'rose', 6),
    (ws_id, 'hr', 'HR & Admin', '📋', 'cyan', 7),
    (ws_id, 'general', 'General', '🔗', 'slate', 8)
  ON CONFLICT (workspace_id, key) DO NOTHING;
  
  -- Insert default placeholder tools (URLs can be updated by admins)
  INSERT INTO orbit_tools (workspace_id, key, name, default_url, emoji, category, target_roles, signal_key, is_pinned_default, position, created_by) VALUES
    -- Sales Tools
    (ws_id, 'crm', 'CRM', '#', '👥', 'sales', ARRAY['sales'], 'leads_total', true, 1, creator_id),
    (ws_id, 'quick_quote', 'Quick Quote', '#', '⚡', 'sales', ARRAY['sales'], 'leads_new', true, 2, creator_id),
    (ws_id, 'plan_compare', 'Plan Comparison', '#', '📊', 'sales', ARRAY['sales'], NULL, false, 3, creator_id),
    (ws_id, 'follow_ups', 'Follow-ups', '#', '📞', 'sales', ARRAY['sales'], 'leads_follow_up', false, 4, creator_id),
    
    -- Concierge Tools
    (ws_id, 'member_portal', 'Member Portal', '#', '👤', 'concierge', ARRAY['concierge'], NULL, true, 1, creator_id),
    (ws_id, 'concierge_queue', 'Service Queue', '#', '📋', 'concierge', ARRAY['concierge'], 'concierge_queue', true, 2, creator_id),
    (ws_id, 'telehealth', 'Telehealth', '#', '🏥', 'concierge', ARRAY['concierge'], NULL, false, 3, creator_id),
    (ws_id, 'knowledge_base', 'Knowledge Base', '#', '📚', 'concierge', ARRAY['concierge'], NULL, false, 4, creator_id),
    (ws_id, 'call_scripts', 'Call Scripts', '#', '📝', 'concierge', ARRAY['concierge'], NULL, false, 5, creator_id),
    
    -- Support Tools
    (ws_id, 'ticket_console', 'Ticket Console', '#', '🎫', 'support', ARRAY['concierge', 'it'], 'tickets_open', true, 1, creator_id),
    (ws_id, 'sla_dashboard', 'SLA Dashboard', '#', '⏱️', 'support', ARRAY['concierge', 'it', 'leadership'], 'tickets_sla_risk', false, 2, creator_id),
    (ws_id, 'macros', 'Response Macros', '#', '📋', 'support', ARRAY['concierge'], NULL, false, 3, creator_id),
    
    -- Accounting Tools
    (ws_id, 'billing_portal', 'Billing Portal', '#', '💳', 'accounting', ARRAY['accounting'], NULL, true, 1, creator_id),
    (ws_id, 'invoices', 'Invoices', '#', '📄', 'accounting', ARRAY['accounting'], NULL, false, 2, creator_id),
    (ws_id, 'expense_reports', 'Expense Reports', '#', '🧾', 'accounting', ARRAY['accounting'], NULL, false, 3, creator_id),
    (ws_id, 'reconciliation', 'Reconciliation', '#', '✅', 'accounting', ARRAY['accounting'], 'accounting_exceptions', false, 4, creator_id),
    (ws_id, 'approvals', 'Approvals', '#', '👍', 'accounting', ARRAY['accounting', 'leadership'], 'approvals_pending', true, 5, creator_id),
    
    -- IT Tools
    (ws_id, 'supabase', 'Supabase', 'https://supabase.com/dashboard', '⚡', 'it', ARRAY['it'], NULL, true, 1, creator_id),
    (ws_id, 'hosting', 'Hosting', '#', '☁️', 'it', ARRAY['it'], NULL, false, 2, creator_id),
    (ws_id, 'monitoring', 'Monitoring', '#', '📈', 'it', ARRAY['it'], 'it_incidents', true, 3, creator_id),
    (ws_id, 'logs', 'Logs', '#', '📜', 'it', ARRAY['it'], NULL, false, 4, creator_id),
    (ws_id, 'repos', 'Repositories', 'https://github.com', '💾', 'it', ARRAY['it'], NULL, false, 5, creator_id),
    
    -- Leadership Tools
    (ws_id, 'kpi_dashboard', 'KPI Dashboard', '#', '📊', 'leadership', ARRAY['leadership'], NULL, true, 1, creator_id),
    (ws_id, 'team_reports', 'Team Reports', '#', '👥', 'leadership', ARRAY['leadership'], NULL, false, 2, creator_id),
    (ws_id, 'announcements', 'Announcements', '#', '📢', 'leadership', ARRAY['leadership'], NULL, true, 3, creator_id),
    (ws_id, 'analytics', 'Analytics', '#', '📈', 'leadership', ARRAY['leadership'], NULL, false, 4, creator_id),
    
    -- HR Tools
    (ws_id, 'hr_portal', 'HR Portal', '#', '📋', 'hr', ARRAY[]::TEXT[], NULL, false, 1, creator_id),
    (ws_id, 'pto_tracker', 'PTO Tracker', '#', '🏖️', 'hr', ARRAY[]::TEXT[], NULL, false, 2, creator_id),
    (ws_id, 'training', 'Training', '#', '🎓', 'hr', ARRAY[]::TEXT[], NULL, false, 3, creator_id),
    
    -- General
    (ws_id, 'company_site', 'MPB Website', 'https://mpbhealth.com', '🌐', 'general', ARRAY[]::TEXT[], NULL, false, 1, creator_id),
    (ws_id, 'intranet', 'Intranet', '#', '🏢', 'general', ARRAY[]::TEXT[], NULL, false, 2, creator_id)
  ON CONFLICT (workspace_id, key) DO NOTHING;
  
  -- Insert default integrations (disabled by default)
  INSERT INTO orbit_integrations (workspace_id, key, name, type, is_enabled, created_by) VALUES
    (ws_id, 'support', 'Support Ticketing', 'both', false, creator_id),
    (ws_id, 'leads', 'Sales Leads', 'both', false, creator_id),
    (ws_id, 'concierge', 'Concierge Queue', 'webhooks_push', false, creator_id),
    (ws_id, 'accounting', 'Accounting System', 'signals_pull', false, creator_id),
    (ws_id, 'it', 'IT Monitoring', 'webhooks_push', false, creator_id)
  ON CONFLICT (workspace_id, key) DO NOTHING;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- AUTO-SEED ON WORKSPACE CREATION
-- ============================================================================

CREATE OR REPLACE FUNCTION auto_seed_workspace_tools()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM seed_workspace_tools(NEW.id, NEW.created_by);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER seed_workspace_tools_on_create
  AFTER INSERT ON workspaces
  FOR EACH ROW EXECUTE FUNCTION auto_seed_workspace_tools();

