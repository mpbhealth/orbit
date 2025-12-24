/**
 * MPB Orbit - Role Toolpack Seeds
 * Pre-built universe configurations for each department role at MPB Health
 * 
 * These seeds are used during onboarding to give each team member
 * a "pre-built universe" with their essential tools on first login.
 * 
 * Structure:
 * - Each role has default galaxies (link categories)
 * - Each galaxy has quicklinks (individual tool links)
 * - Quicklinks can have badge_source for live counts from integrations
 */

import { StationRole, MissionModeConfig } from "@/types/station.types";

// ============================================================================
// TYPES
// ============================================================================

export interface RoleToolpackSeed {
  role: StationRole;
  name: string;
  description: string;
  icon: string;
  color: "cyan" | "emerald" | "amber" | "violet" | "rose";
  galaxies: GalaxySeed[];
  widgets: WidgetSeed[];
  dockActions: string[];
  defaultMissionMode: string;
  missionModeConfig?: Partial<MissionModeConfig>;
}

export interface GalaxySeed {
  name: string;
  description?: string;
  icon: string;
  color: "cyan" | "emerald" | "amber" | "violet" | "rose";
  position: number;
  links: QuicklinkSeed[];
}

export interface QuicklinkSeed {
  label: string;
  url: string;
  icon?: string;
  emoji?: string;
  description?: string;
  badge_source?: string; // Integration signal key for live badges
  position: number;
}

export interface WidgetSeed {
  widget_type: string;
  zone: "briefing" | "alerts" | "queues" | "myWork" | "tools";
  position: number;
  size: "small" | "medium" | "large" | "full";
  config?: Record<string, unknown>;
}

// ============================================================================
// MPB HEALTH ROLE TOOLPACK SEEDS
// ============================================================================

export const MPB_ROLE_TOOLPACKS: RoleToolpackSeed[] = [
  // =========================================================================
  // CONCIERGE ROLE
  // =========================================================================
  {
    role: "concierge",
    name: "Concierge Station",
    description: "Member support, patient intake, and service excellence",
    icon: "headphones",
    color: "cyan",
    defaultMissionMode: "triage",
    galaxies: [
      {
        name: "Member Tools",
        description: "Core concierge applications",
        icon: "users",
        color: "cyan",
        position: 0,
        links: [
          {
            label: "Concierge Portal",
            url: "https://concierge.mpb.health",
            emoji: "🎧",
            description: "Main member portal",
            badge_source: "concierge_tickets",
            position: 0,
          },
          {
            label: "Patient Check-In",
            url: "https://checkin.mpb.health",
            emoji: "✅",
            description: "Appointment check-in system",
            badge_source: "pending_checkins",
            position: 1,
          },
          {
            label: "Appointment Calendar",
            url: "https://calendar.mpb.health",
            emoji: "📅",
            description: "Schedule & availability",
            position: 2,
          },
          {
            label: "Member Lookup",
            url: "https://members.mpb.health/search",
            emoji: "🔍",
            description: "Find member records",
            position: 3,
          },
          {
            label: "Support Tickets",
            url: "https://tickets.mpb.health",
            emoji: "🎫",
            description: "Ticket management",
            badge_source: "support_tickets_open",
            position: 4,
          },
        ],
      },
      {
        name: "Quick Reference",
        description: "Knowledge base and guides",
        icon: "book-open",
        color: "violet",
        position: 1,
        links: [
          {
            label: "Staff Directory",
            url: "https://directory.mpb.health",
            emoji: "👥",
            position: 0,
          },
          {
            label: "FAQ & Policies",
            url: "https://wiki.mpb.health/concierge",
            emoji: "📋",
            description: "Standard procedures",
            position: 1,
          },
          {
            label: "Call Scripts",
            url: "https://scripts.mpb.health",
            emoji: "📞",
            description: "Phone templates",
            position: 2,
          },
          {
            label: "Escalation Guide",
            url: "https://wiki.mpb.health/escalation",
            emoji: "🚨",
            description: "When to escalate",
            position: 3,
          },
        ],
      },
    ],
    widgets: [
      { widget_type: "ticket_queue", zone: "queues", position: 0, size: "large", config: { title: "Support Queue" } },
      { widget_type: "task_list", zone: "myWork", position: 0, size: "medium", config: { filter: "today" } },
      { widget_type: "sla_timer", zone: "alerts", position: 0, size: "small" },
      { widget_type: "mentions_feed", zone: "alerts", position: 1, size: "medium" },
    ],
    dockActions: ["quick-add", "universal-inbox", "queues", "search", "messages"],
  },

  // =========================================================================
  // SALES ROLE
  // =========================================================================
  {
    role: "sales",
    name: "Sales Station",
    description: "Lead management, pipeline tracking, and deal workflows",
    icon: "trending-up",
    color: "emerald",
    defaultMissionMode: "command",
    galaxies: [
      {
        name: "Sales Tools",
        description: "Core sales applications",
        icon: "briefcase",
        color: "emerald",
        position: 0,
        links: [
          {
            label: "Quick Quote Leads",
            url: "https://leads.mpb.health",
            emoji: "📝",
            description: "Lead inbox",
            badge_source: "new_leads",
            position: 0,
          },
          {
            label: "Pipeline Board",
            url: "https://pipeline.mpb.health",
            emoji: "📊",
            description: "Deal tracking",
            position: 1,
          },
          {
            label: "Quote Builder",
            url: "https://quotes.mpb.health",
            emoji: "💰",
            description: "Create proposals",
            position: 2,
          },
          {
            label: "Plan Comparisons",
            url: "https://plans.mpb.health/compare",
            emoji: "📋",
            description: "Side-by-side plans",
            position: 3,
          },
          {
            label: "Commission Tracker",
            url: "https://commissions.mpb.health",
            emoji: "💵",
            description: "Your earnings",
            position: 4,
          },
        ],
      },
      {
        name: "Resources",
        description: "Sales enablement",
        icon: "file-text",
        color: "amber",
        position: 1,
        links: [
          {
            label: "Sales Playbook",
            url: "https://wiki.mpb.health/sales-playbook",
            emoji: "📖",
            position: 0,
          },
          {
            label: "Competitor Intel",
            url: "https://wiki.mpb.health/competitors",
            emoji: "🔍",
            position: 1,
          },
          {
            label: "Objection Handling",
            url: "https://wiki.mpb.health/objections",
            emoji: "🛡️",
            position: 2,
          },
          {
            label: "Sales Collateral",
            url: "https://drive.google.com/drive/sales-materials",
            emoji: "📁",
            position: 3,
          },
        ],
      },
    ],
    widgets: [
      { widget_type: "lead_inbox", zone: "queues", position: 0, size: "large" },
      { widget_type: "pipeline_summary", zone: "briefing", position: 0, size: "medium" },
      { widget_type: "kpi_dashboard", zone: "briefing", position: 1, size: "medium", config: { metrics: ["deals_closed", "revenue", "conversion_rate"] } },
      { widget_type: "task_list", zone: "myWork", position: 0, size: "medium", config: { filter: "follow_ups" } },
    ],
    dockActions: ["quick-add", "universal-inbox", "quicklinks", "search", "ai-copilot"],
  },

  // =========================================================================
  // ACCOUNTING ROLE
  // =========================================================================
  {
    role: "accounting",
    name: "Accounting Station",
    description: "Financial operations, approvals, and reporting",
    icon: "calculator",
    color: "amber",
    defaultMissionMode: "command",
    galaxies: [
      {
        name: "Financial Tools",
        description: "Core accounting applications",
        icon: "wallet",
        color: "amber",
        position: 0,
        links: [
          {
            label: "Accounting Approvals",
            url: "https://approvals.mpb.health",
            emoji: "✓",
            description: "Pending approvals",
            badge_source: "pending_approvals",
            position: 0,
          },
          {
            label: "Invoice System",
            url: "https://invoices.mpb.health",
            emoji: "🧾",
            description: "Invoice management",
            badge_source: "unpaid_invoices",
            position: 1,
          },
          {
            label: "Expense Reports",
            url: "https://expenses.mpb.health",
            emoji: "💳",
            description: "Expense tracking",
            position: 2,
          },
          {
            label: "Payroll Portal",
            url: "https://payroll.mpb.health",
            emoji: "💵",
            description: "Payroll processing",
            position: 3,
          },
          {
            label: "Bank Reconciliation",
            url: "https://reconcile.mpb.health",
            emoji: "🏦",
            description: "Account matching",
            position: 4,
          },
        ],
      },
      {
        name: "Reports & Analytics",
        description: "Financial reporting",
        icon: "bar-chart",
        color: "violet",
        position: 1,
        links: [
          {
            label: "Financial Dashboard",
            url: "https://reports.mpb.health/finance",
            emoji: "📊",
            position: 0,
          },
          {
            label: "AR Aging Report",
            url: "https://reports.mpb.health/ar-aging",
            emoji: "📈",
            position: 1,
          },
          {
            label: "Month-End Reports",
            url: "https://reports.mpb.health/month-end",
            emoji: "📅",
            position: 2,
          },
          {
            label: "Audit Trail",
            url: "https://audit.mpb.health",
            emoji: "🔍",
            position: 3,
          },
        ],
      },
    ],
    widgets: [
      { widget_type: "approval_queue", zone: "queues", position: 0, size: "large" },
      { widget_type: "exception_alerts", zone: "alerts", position: 0, size: "medium" },
      { widget_type: "kpi_dashboard", zone: "briefing", position: 0, size: "medium", config: { metrics: ["pending_invoices", "outstanding_balance"] } },
      { widget_type: "task_list", zone: "myWork", position: 0, size: "medium" },
    ],
    dockActions: ["quick-add", "universal-inbox", "quicklinks", "search", "automations"],
  },

  // =========================================================================
  // IT ROLE
  // =========================================================================
  {
    role: "it",
    name: "IT Station",
    description: "Technical support, monitoring, and DevOps",
    icon: "server",
    color: "violet",
    defaultMissionMode: "triage",
    galaxies: [
      {
        name: "IT Support",
        description: "Support tools",
        icon: "headphones",
        color: "cyan",
        position: 0,
        links: [
          {
            label: "IT Tickets",
            url: "https://support.mpb.health/it",
            emoji: "🎫",
            description: "IT support queue",
            badge_source: "it_tickets_open",
            position: 0,
          },
          {
            label: "Asset Manager",
            url: "https://assets.mpb.health",
            emoji: "💻",
            description: "Hardware inventory",
            position: 1,
          },
          {
            label: "Password Resets",
            url: "https://identity.mpb.health/admin",
            emoji: "🔐",
            description: "User account admin",
            position: 2,
          },
          {
            label: "Remote Support",
            url: "https://remote.mpb.health",
            emoji: "🖥️",
            description: "Remote desktop",
            position: 3,
          },
        ],
      },
      {
        name: "DevOps",
        description: "Development and operations",
        icon: "terminal",
        color: "violet",
        position: 1,
        links: [
          {
            label: "IT Monitoring",
            url: "https://monitoring.mpb.health",
            emoji: "📊",
            description: "System health",
            badge_source: "active_incidents",
            position: 0,
          },
          {
            label: "Supabase Dashboard",
            url: "https://supabase.com/dashboard",
            emoji: "⚡",
            position: 1,
          },
          {
            label: "Vercel",
            url: "https://vercel.com/mpb-health",
            emoji: "▲",
            position: 2,
          },
          {
            label: "GitHub",
            url: "https://github.com/mpb-health",
            emoji: "🐙",
            position: 3,
          },
          {
            label: "Logs & Traces",
            url: "https://logs.mpb.health",
            emoji: "📝",
            position: 4,
          },
        ],
      },
      {
        name: "Security",
        description: "Security tools",
        icon: "shield",
        color: "rose",
        position: 2,
        links: [
          {
            label: "Security Dashboard",
            url: "https://security.mpb.health",
            emoji: "🛡️",
            badge_source: "security_alerts",
            position: 0,
          },
          {
            label: "Access Reviews",
            url: "https://access.mpb.health",
            emoji: "👤",
            position: 1,
          },
          {
            label: "Compliance",
            url: "https://compliance.mpb.health",
            emoji: "✓",
            position: 2,
          },
        ],
      },
    ],
    widgets: [
      { widget_type: "incident_feed", zone: "alerts", position: 0, size: "medium" },
      { widget_type: "ticket_queue", zone: "queues", position: 0, size: "large", config: { type: "it_support" } },
      { widget_type: "system_health", zone: "briefing", position: 0, size: "medium" },
      { widget_type: "task_list", zone: "myWork", position: 0, size: "medium" },
    ],
    dockActions: ["quick-add", "universal-inbox", "queues", "search", "automations", "ai-copilot"],
  },

  // =========================================================================
  // LEADERSHIP ROLE
  // =========================================================================
  {
    role: "leadership",
    name: "Leadership Station",
    description: "Strategic oversight, team management, and KPIs",
    icon: "crown",
    color: "rose",
    defaultMissionMode: "leadership",
    galaxies: [
      {
        name: "Executive Tools",
        description: "Leadership dashboards",
        icon: "crown",
        color: "rose",
        position: 0,
        links: [
          {
            label: "Executive Dashboard",
            url: "https://dashboard.mpb.health/executive",
            emoji: "📊",
            description: "High-level KPIs",
            position: 0,
          },
          {
            label: "Team Performance",
            url: "https://reports.mpb.health/team",
            emoji: "👥",
            description: "Team metrics",
            position: 1,
          },
          {
            label: "Escalations",
            url: "https://escalations.mpb.health",
            emoji: "🚨",
            description: "Items needing attention",
            badge_source: "escalations",
            position: 2,
          },
          {
            label: "Strategic Planning",
            url: "https://strategy.mpb.health",
            emoji: "🎯",
            description: "Goals and OKRs",
            position: 3,
          },
        ],
      },
      {
        name: "Reports",
        description: "Analytics and reporting",
        icon: "bar-chart",
        color: "amber",
        position: 1,
        links: [
          {
            label: "Weekly Reports",
            url: "https://reports.mpb.health/weekly",
            emoji: "📅",
            position: 0,
          },
          {
            label: "Financial Overview",
            url: "https://reports.mpb.health/finance",
            emoji: "💰",
            position: 1,
          },
          {
            label: "Member Analytics",
            url: "https://analytics.mpb.health/members",
            emoji: "📈",
            position: 2,
          },
          {
            label: "Operations Metrics",
            url: "https://reports.mpb.health/ops",
            emoji: "⚙️",
            position: 3,
          },
        ],
      },
      {
        name: "Admin",
        description: "Administrative tools",
        icon: "settings",
        color: "violet",
        position: 2,
        links: [
          {
            label: "User Management",
            url: "https://admin.mpb.health/users",
            emoji: "👤",
            position: 0,
          },
          {
            label: "Workspace Settings",
            url: "https://admin.mpb.health/workspace",
            emoji: "⚙️",
            position: 1,
          },
          {
            label: "Audit Logs",
            url: "https://admin.mpb.health/audit",
            emoji: "📋",
            position: 2,
          },
        ],
      },
    ],
    widgets: [
      { widget_type: "kpi_dashboard", zone: "briefing", position: 0, size: "large", config: { metrics: ["team_productivity", "revenue", "customer_satisfaction"] } },
      { widget_type: "team_workload", zone: "queues", position: 0, size: "medium" },
      { widget_type: "approval_queue", zone: "myWork", position: 0, size: "medium" },
      { widget_type: "broadcast_console", zone: "alerts", position: 0, size: "medium" },
      { widget_type: "calendar_preview", zone: "briefing", position: 1, size: "medium" },
    ],
    dockActions: ["quick-add", "universal-inbox", "quicklinks", "search", "ai-copilot", "messages"],
  },

  // =========================================================================
  // CUSTOM ROLE (Blank slate)
  // =========================================================================
  {
    role: "custom",
    name: "Custom Station",
    description: "Build your own command station",
    icon: "settings",
    color: "cyan",
    defaultMissionMode: "command",
    galaxies: [
      {
        name: "My Tools",
        description: "Add your favorite tools",
        icon: "star",
        color: "cyan",
        position: 0,
        links: [],
      },
    ],
    widgets: [
      { widget_type: "task_list", zone: "myWork", position: 0, size: "large", config: { filter: "assigned_to_me" } },
      { widget_type: "mentions_feed", zone: "alerts", position: 0, size: "medium" },
    ],
    dockActions: ["quick-add", "universal-inbox", "search", "quicklinks"],
  },
];

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get toolpack seed for a specific role
 */
export function getToolpackForRole(role: StationRole): RoleToolpackSeed | undefined {
  return MPB_ROLE_TOOLPACKS.find(t => t.role === role);
}

/**
 * Convert toolpack to Supabase role_templates format
 */
export function toolpackToRoleTemplate(toolpack: RoleToolpackSeed) {
  return {
    key: toolpack.role,
    name: toolpack.name,
    description: toolpack.description,
    icon: toolpack.icon,
    color: toolpack.color,
    station_seed: {
      widgets: toolpack.widgets,
      layout: {
        zones: {
          briefing: { collapsed: false, title: "Mission Briefing" },
          alerts: { collapsed: false, title: "Alerts & Mentions" },
          queues: { collapsed: false, title: toolpack.role === "sales" ? "Lead Inbox" : "Queues" },
          myWork: { collapsed: false, title: "My Work" },
        },
        pinnedGalaxies: [],
        theme: "default",
      },
    },
    dock_seed: {
      actions: toolpack.dockActions.map((id, i) => ({ id, enabled: true, position: i })),
      collapsed: false,
    },
    quicklinks_seed: toolpack.galaxies.map(g => ({
      name: g.name,
      description: g.description,
      icon: g.icon,
      color: g.color,
      position: g.position,
      links: g.links.map(l => ({
        label: l.label,
        url: l.url,
        emoji: l.emoji,
        icon: l.icon,
        description: l.description,
        badge_source: l.badge_source,
        position: l.position,
      })),
    })),
    is_default: true,
  };
}

/**
 * Generate SQL INSERT statement for seeding role templates
 */
export function generateRoleTemplateSeedSQL(): string {
  const statements = MPB_ROLE_TOOLPACKS.map(toolpack => {
    const template = toolpackToRoleTemplate(toolpack);
    return `
INSERT INTO role_templates (workspace_id, key, name, description, icon, color, station_seed, dock_seed, quicklinks_seed, is_default)
VALUES (
  NULL,
  '${template.key}',
  '${template.name}',
  '${template.description}',
  '${template.icon}',
  '${template.color}',
  '${JSON.stringify(template.station_seed).replace(/'/g, "''")}'::jsonb,
  '${JSON.stringify(template.dock_seed).replace(/'/g, "''")}'::jsonb,
  '${JSON.stringify(template.quicklinks_seed).replace(/'/g, "''")}'::jsonb,
  ${template.is_default}
)
ON CONFLICT (workspace_id, key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  station_seed = EXCLUDED.station_seed,
  dock_seed = EXCLUDED.dock_seed,
  quicklinks_seed = EXCLUDED.quicklinks_seed;
    `.trim();
  });

  return statements.join("\n\n");
}



