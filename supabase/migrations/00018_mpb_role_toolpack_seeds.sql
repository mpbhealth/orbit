-- =============================================================================
-- MPB Health Role Toolpack Seeds
-- Migration: 00018_mpb_role_toolpack_seeds.sql
-- =============================================================================
-- Pre-built universe configurations for each department role at MPB Health
-- These seeds give each team member a "pre-built universe" on first login
-- =============================================================================

-- Clear existing role templates and re-seed with MPB-specific versions
-- Note: role_templates table uses 'role station_role' as unique key
DELETE FROM role_templates WHERE role IN ('concierge', 'sales', 'accounting', 'it', 'leadership', 'custom');

-- ============================================================================
-- CONCIERGE ROLE TEMPLATE
-- ============================================================================
INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets)
VALUES (
  'concierge',
  'Concierge Station',
  'Member support, patient intake, and service excellence',
  'HeadphonesIcon',
  'cyan',
  '{
    "zones": {
      "briefing": {"collapsed": false, "title": "Today''s Service Queue"},
      "alerts": {"collapsed": false, "title": "Priority Alerts"},
      "queues": {"collapsed": false, "title": "Member Tickets"},
      "myWork": {"collapsed": false, "title": "My Tasks"}
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Member Tools",
      "description": "Core concierge applications",
      "icon": "UsersIcon",
      "color": "cyan",
      "position": 0,
      "links": [
        {"label": "Concierge Portal", "url": "https://concierge.mpb.health", "emoji": "🎧", "description": "Main member portal", "badge_source": "concierge_tickets", "position": 0},
        {"label": "Patient Check-In", "url": "https://checkin.mpb.health", "emoji": "✅", "description": "Appointment check-in", "badge_source": "pending_checkins", "position": 1},
        {"label": "Appointment Calendar", "url": "https://calendar.mpb.health", "emoji": "📅", "position": 2},
        {"label": "Member Lookup", "url": "https://members.mpb.health/search", "emoji": "🔍", "position": 3},
        {"label": "Support Tickets", "url": "https://tickets.mpb.health", "emoji": "🎫", "badge_source": "support_tickets_open", "position": 4}
      ]
    },
    {
      "name": "Quick Reference",
      "description": "Knowledge base and guides",
      "icon": "BookOpenIcon",
      "color": "violet",
      "position": 1,
      "links": [
        {"label": "Staff Directory", "url": "https://directory.mpb.health", "emoji": "👥", "position": 0},
        {"label": "FAQ & Policies", "url": "https://wiki.mpb.health/concierge", "emoji": "📋", "position": 1},
        {"label": "Call Scripts", "url": "https://scripts.mpb.health", "emoji": "📞", "position": 2},
        {"label": "Escalation Guide", "url": "https://wiki.mpb.health/escalation", "emoji": "🚨", "position": 3}
      ]
    }
  ]'::jsonb,
  '[
    {"type": "mission_briefing", "title": "Today''s Service Queue", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "queue", "title": "Support Queue", "position": {"x": 4, "y": 0, "w": 4, "h": 3}, "config": {"type": "support_tickets"}},
    {"type": "my_work", "title": "My Tasks", "position": {"x": 0, "y": 2, "w": 4, "h": 3}},
    {"type": "mentions", "title": "Mentions", "position": {"x": 8, "y": 0, "w": 4, "h": 2}},
    {"type": "quicklinks", "title": "Quick Links", "position": {"x": 8, "y": 2, "w": 4, "h": 2}, "is_pinned": true}
  ]'::jsonb
);

-- ============================================================================
-- SALES ROLE TEMPLATE
-- ============================================================================
INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets)
VALUES (
  'sales',
  'Sales Station',
  'Lead management, pipeline tracking, and deal workflows',
  'TrendingUpIcon',
  'emerald',
  '{
    "zones": {
      "briefing": {"collapsed": false, "title": "Today''s Targets"},
      "alerts": {"collapsed": false, "title": "Hot Leads"},
      "queues": {"collapsed": false, "title": "Lead Inbox"},
      "myWork": {"collapsed": false, "title": "Follow-ups"}
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Sales Tools",
      "description": "Core sales applications",
      "icon": "BriefcaseIcon",
      "color": "emerald",
      "position": 0,
      "links": [
        {"label": "Quick Quote Leads", "url": "https://leads.mpb.health", "emoji": "📝", "description": "Lead inbox", "badge_source": "new_leads", "position": 0},
        {"label": "Pipeline Board", "url": "https://pipeline.mpb.health", "emoji": "📊", "position": 1},
        {"label": "Quote Builder", "url": "https://quotes.mpb.health", "emoji": "💰", "position": 2},
        {"label": "Plan Comparisons", "url": "https://plans.mpb.health/compare", "emoji": "📋", "position": 3},
        {"label": "Commission Tracker", "url": "https://commissions.mpb.health", "emoji": "💵", "position": 4}
      ]
    },
    {
      "name": "Resources",
      "description": "Sales enablement",
      "icon": "FileTextIcon",
      "color": "amber",
      "position": 1,
      "links": [
        {"label": "Sales Playbook", "url": "https://wiki.mpb.health/sales-playbook", "emoji": "📖", "position": 0},
        {"label": "Competitor Intel", "url": "https://wiki.mpb.health/competitors", "emoji": "🔍", "position": 1},
        {"label": "Objection Handling", "url": "https://wiki.mpb.health/objections", "emoji": "🛡️", "position": 2},
        {"label": "Sales Collateral", "url": "https://drive.google.com/drive/sales-materials", "emoji": "📁", "position": 3}
      ]
    }
  ]'::jsonb,
  '[
    {"type": "mission_briefing", "title": "Today''s Targets", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "queue", "title": "Lead Inbox", "position": {"x": 4, "y": 0, "w": 4, "h": 3}, "config": {"type": "leads"}},
    {"type": "kpi", "title": "Sales KPIs", "position": {"x": 8, "y": 0, "w": 4, "h": 2}, "config": {"metrics": ["deals_closed", "revenue", "conversion_rate"]}},
    {"type": "my_work", "title": "Follow-ups", "position": {"x": 0, "y": 2, "w": 4, "h": 3}},
    {"type": "quicklinks", "title": "Sales Tools", "position": {"x": 8, "y": 2, "w": 4, "h": 2}, "is_pinned": true}
  ]'::jsonb
);

-- ============================================================================
-- ACCOUNTING ROLE TEMPLATE
-- ============================================================================
INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets)
VALUES (
  'accounting',
  'Accounting Station',
  'Financial operations, approvals, and reporting',
  'CalculatorIcon',
  'amber',
  '{
    "zones": {
      "briefing": {"collapsed": false, "title": "Daily Checklist"},
      "alerts": {"collapsed": false, "title": "Billing Exceptions"},
      "queues": {"collapsed": false, "title": "Pending Approvals"},
      "myWork": {"collapsed": false, "title": "My Tasks"}
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Financial Tools",
      "description": "Core accounting applications",
      "icon": "WalletIcon",
      "color": "amber",
      "position": 0,
      "links": [
        {"label": "Accounting Approvals", "url": "https://approvals.mpb.health", "emoji": "✓", "description": "Pending approvals", "badge_source": "pending_approvals", "position": 0},
        {"label": "Invoice System", "url": "https://invoices.mpb.health", "emoji": "🧾", "badge_source": "unpaid_invoices", "position": 1},
        {"label": "Expense Reports", "url": "https://expenses.mpb.health", "emoji": "💳", "position": 2},
        {"label": "Payroll Portal", "url": "https://payroll.mpb.health", "emoji": "💵", "position": 3},
        {"label": "Bank Reconciliation", "url": "https://reconcile.mpb.health", "emoji": "🏦", "position": 4}
      ]
    },
    {
      "name": "Reports & Analytics",
      "description": "Financial reporting",
      "icon": "BarChartIcon",
      "color": "violet",
      "position": 1,
      "links": [
        {"label": "Financial Dashboard", "url": "https://reports.mpb.health/finance", "emoji": "📊", "position": 0},
        {"label": "AR Aging Report", "url": "https://reports.mpb.health/ar-aging", "emoji": "📈", "position": 1},
        {"label": "Month-End Reports", "url": "https://reports.mpb.health/month-end", "emoji": "📅", "position": 2},
        {"label": "Audit Trail", "url": "https://audit.mpb.health", "emoji": "🔍", "position": 3}
      ]
    }
  ]'::jsonb,
  '[
    {"type": "mission_briefing", "title": "Daily Checklist", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "queue", "title": "Pending Approvals", "position": {"x": 4, "y": 0, "w": 4, "h": 3}, "config": {"type": "approvals"}},
    {"type": "kpi", "title": "Financial KPIs", "position": {"x": 8, "y": 0, "w": 4, "h": 2}, "config": {"metrics": ["pending_invoices", "outstanding_balance"]}},
    {"type": "quicklinks", "title": "Accounting Tools", "position": {"x": 0, "y": 2, "w": 4, "h": 2}, "is_pinned": true}
  ]'::jsonb
);

-- ============================================================================
-- IT ROLE TEMPLATE
-- ============================================================================
INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets)
VALUES (
  'it',
  'IT Station',
  'Technical support, monitoring, and DevOps',
  'ServerIcon',
  'violet',
  '{
    "zones": {
      "briefing": {"collapsed": false, "title": "System Status"},
      "alerts": {"collapsed": false, "title": "Critical Alerts"},
      "queues": {"collapsed": false, "title": "IT Support Queue"},
      "myWork": {"collapsed": false, "title": "Assigned Issues"}
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "IT Support",
      "description": "Support tools",
      "icon": "HeadphonesIcon",
      "color": "cyan",
      "position": 0,
      "links": [
        {"label": "IT Tickets", "url": "https://support.mpb.health/it", "emoji": "🎫", "badge_source": "it_tickets_open", "position": 0},
        {"label": "Asset Manager", "url": "https://assets.mpb.health", "emoji": "💻", "position": 1},
        {"label": "Password Resets", "url": "https://identity.mpb.health/admin", "emoji": "🔐", "position": 2},
        {"label": "Remote Support", "url": "https://remote.mpb.health", "emoji": "🖥️", "position": 3}
      ]
    },
    {
      "name": "DevOps",
      "description": "Development and operations",
      "icon": "TerminalIcon",
      "color": "violet",
      "position": 1,
      "links": [
        {"label": "IT Monitoring", "url": "https://monitoring.mpb.health", "emoji": "📊", "badge_source": "active_incidents", "position": 0},
        {"label": "Supabase Dashboard", "url": "https://supabase.com/dashboard", "emoji": "⚡", "position": 1},
        {"label": "Vercel", "url": "https://vercel.com/mpb-health", "emoji": "▲", "position": 2},
        {"label": "GitHub", "url": "https://github.com/mpb-health", "emoji": "🐙", "position": 3},
        {"label": "Logs & Traces", "url": "https://logs.mpb.health", "emoji": "📝", "position": 4}
      ]
    },
    {
      "name": "Security",
      "description": "Security tools",
      "icon": "ShieldIcon",
      "color": "rose",
      "position": 2,
      "links": [
        {"label": "Security Dashboard", "url": "https://security.mpb.health", "emoji": "🛡️", "badge_source": "security_alerts", "position": 0},
        {"label": "Access Reviews", "url": "https://access.mpb.health", "emoji": "👤", "position": 1},
        {"label": "Compliance", "url": "https://compliance.mpb.health", "emoji": "✓", "position": 2}
      ]
    }
  ]'::jsonb,
  '[
    {"type": "mission_briefing", "title": "System Status", "position": {"x": 0, "y": 0, "w": 4, "h": 2}},
    {"type": "queue", "title": "IT Support Queue", "position": {"x": 4, "y": 0, "w": 4, "h": 3}, "config": {"type": "it_support"}},
    {"type": "integration_signals", "title": "System Health", "position": {"x": 8, "y": 0, "w": 4, "h": 3}},
    {"type": "my_work", "title": "Assigned Issues", "position": {"x": 0, "y": 2, "w": 4, "h": 3}}
  ]'::jsonb
);

-- ============================================================================
-- LEADERSHIP ROLE TEMPLATE
-- ============================================================================
INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets)
VALUES (
  'leadership',
  'Leadership Station',
  'Strategic oversight, team management, and KPIs',
  'CrownIcon',
  'rose',
  '{
    "zones": {
      "briefing": {"collapsed": false, "title": "Executive Brief"},
      "alerts": {"collapsed": false, "title": "Escalations & Risks"},
      "queues": {"collapsed": false, "title": "Team Overview"},
      "myWork": {"collapsed": false, "title": "Strategic Approvals"}
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "Executive Tools",
      "description": "Leadership dashboards",
      "icon": "CrownIcon",
      "color": "rose",
      "position": 0,
      "links": [
        {"label": "Executive Dashboard", "url": "https://dashboard.mpb.health/executive", "emoji": "📊", "position": 0},
        {"label": "Team Performance", "url": "https://reports.mpb.health/team", "emoji": "👥", "position": 1},
        {"label": "Escalations", "url": "https://escalations.mpb.health", "emoji": "🚨", "badge_source": "escalations", "position": 2},
        {"label": "Strategic Planning", "url": "https://strategy.mpb.health", "emoji": "🎯", "position": 3}
      ]
    },
    {
      "name": "Reports",
      "description": "Analytics and reporting",
      "icon": "BarChartIcon",
      "color": "amber",
      "position": 1,
      "links": [
        {"label": "Weekly Reports", "url": "https://reports.mpb.health/weekly", "emoji": "📅", "position": 0},
        {"label": "Financial Overview", "url": "https://reports.mpb.health/finance", "emoji": "💰", "position": 1},
        {"label": "Member Analytics", "url": "https://analytics.mpb.health/members", "emoji": "📈", "position": 2},
        {"label": "Operations Metrics", "url": "https://reports.mpb.health/ops", "emoji": "⚙️", "position": 3}
      ]
    },
    {
      "name": "Admin",
      "description": "Administrative tools",
      "icon": "SettingsIcon",
      "color": "violet",
      "position": 2,
      "links": [
        {"label": "User Management", "url": "https://admin.mpb.health/users", "emoji": "👤", "position": 0},
        {"label": "Workspace Settings", "url": "https://admin.mpb.health/workspace", "emoji": "⚙️", "position": 1},
        {"label": "Audit Logs", "url": "https://admin.mpb.health/audit", "emoji": "📋", "position": 2}
      ]
    }
  ]'::jsonb,
  '[
    {"type": "mission_briefing", "title": "Executive Brief", "position": {"x": 0, "y": 0, "w": 6, "h": 2}},
    {"type": "kpi", "title": "Key Metrics", "position": {"x": 6, "y": 0, "w": 6, "h": 2}, "config": {"metrics": ["team_productivity", "revenue", "customer_satisfaction"]}},
    {"type": "team_workload", "title": "Team Workload", "position": {"x": 0, "y": 2, "w": 6, "h": 3}},
    {"type": "mentions", "title": "Escalations", "position": {"x": 6, "y": 2, "w": 3, "h": 2}},
    {"type": "quicklinks", "title": "Leadership Tools", "position": {"x": 9, "y": 2, "w": 3, "h": 2}, "is_pinned": true},
    {"type": "calendar_preview", "title": "Upcoming", "position": {"x": 6, "y": 4, "w": 6, "h": 3}}
  ]'::jsonb
);

-- ============================================================================
-- CUSTOM ROLE TEMPLATE (Blank slate)
-- ============================================================================
INSERT INTO role_templates (role, name, description, icon, color, default_layout, default_galaxies, default_widgets)
VALUES (
  'custom',
  'Custom Station',
  'Build your own command station',
  'SettingsIcon',
  'cyan',
  '{
    "zones": {
      "briefing": {"collapsed": false, "title": "Mission Briefing"},
      "alerts": {"collapsed": false, "title": "Alerts & Mentions"},
      "queues": {"collapsed": false, "title": "Queues"},
      "myWork": {"collapsed": false, "title": "My Work"}
    },
    "pinnedGalaxies": [],
    "theme": "default"
  }'::jsonb,
  '[
    {
      "name": "My Tools",
      "description": "Add your favorite tools",
      "icon": "StarIcon",
      "color": "cyan",
      "position": 0,
      "links": []
    }
  ]'::jsonb,
  '[
    {"type": "my_work", "title": "My Tasks", "position": {"x": 0, "y": 0, "w": 6, "h": 3}},
    {"type": "mentions", "title": "Mentions", "position": {"x": 6, "y": 0, "w": 6, "h": 2}}
  ]'::jsonb
);
