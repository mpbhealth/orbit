/**
 * MPB Orbit Universe - Station Types
 * Personal Starship Command Station type definitions
 */

import { Json } from "./database.types";

// ============================================================================
// ENUMS
// ============================================================================

export type StationRole = 
  | "concierge" 
  | "sales" 
  | "accounting" 
  | "it" 
  | "leadership" 
  | "custom";

export type QuicklinkVisibility = "personal" | "team" | "workspace";

export type BroadcastPriority = "info" | "warning" | "critical" | "celebration";
export type BroadcastStatus = "draft" | "active" | "expired" | "archived";

export type IntegrationLevel = "warp_link" | "read_connector" | "write_connector";

export type RitualType = "shift_start" | "shift_end" | "standup" | "weekly_review" | "custom";

export type WidgetSize = "small" | "medium" | "large" | "full";
export type StationZone = "briefing" | "alerts" | "queues" | "myWork" | "tools";

// ============================================================================
// MISSION MODES
// ============================================================================

export type MissionMode = "command" | "focus" | "triage" | "leadership" | "deep_work";

export interface MissionModeConfig {
  focus: {
    pomodoroMinutes: number;
    breakMinutes: number;
    hideNotifications: boolean;
    hideDock: boolean;
    showOnlyCurrentTask: boolean;
  };
  triage: {
    showQueuesFirst: boolean;
    autoClaimEnabled: boolean;
    slaWarningMinutes: number;
  };
  leadership: {
    showTeamWorkload: boolean;
    showEscalations: boolean;
    showKPIs: boolean;
    refreshIntervalSeconds: number;
  };
  deep_work: {
    dndEnabled: boolean;
    hideNotifications: boolean;
    minimizeDock: boolean;
    blockDuration: number;
  };
}

export interface MissionModeDefinition {
  id: MissionMode;
  name: string;
  description: string;
  icon: string;
  color: "cyan" | "emerald" | "amber" | "violet" | "rose";
  shortcut?: string;
}

export const MISSION_MODE_DEFINITIONS: Record<MissionMode, MissionModeDefinition> = {
  command: {
    id: "command",
    name: "Command",
    description: "Full Station view with all zones",
    icon: "rocket",
    color: "cyan",
    shortcut: "M C",
  },
  focus: {
    id: "focus",
    name: "Focus",
    description: "Single task with Pomodoro timer",
    icon: "target",
    color: "emerald",
    shortcut: "M F",
  },
  triage: {
    id: "triage",
    name: "Triage",
    description: "Queue-first processing mode",
    icon: "inbox",
    color: "amber",
    shortcut: "M T",
  },
  leadership: {
    id: "leadership",
    name: "Leadership",
    description: "Team oversight and KPIs",
    icon: "crown",
    color: "violet",
    shortcut: "M L",
  },
  deep_work: {
    id: "deep_work",
    name: "Deep Work",
    description: "Distraction-free with DND",
    icon: "moon",
    color: "rose",
    shortcut: "M D",
  },
};

// ============================================================================
// STATION LAYOUT
// ============================================================================

export interface ZoneConfig {
  collapsed: boolean;
  title?: string;
  widgets?: string[];
}

export interface LayoutConfig {
  zones: {
    briefing: ZoneConfig;
    alerts: ZoneConfig;
    queues: ZoneConfig;
    myWork: ZoneConfig;
  };
  pinnedGalaxies: string[];
  theme: string;
}

export interface BriefingConfig {
  showRisks: boolean;
  showApprovals: boolean;
  showWaitingOn: boolean;
  showOverdue: boolean;
  aiSummaryEnabled: boolean;
}

// ============================================================================
// CORE ENTITIES
// ============================================================================

export interface UserStation {
  id: string;
  user_id: string;
  workspace_id: string;
  role_template: StationRole;
  layout_config: LayoutConfig;
  briefing_config: BriefingConfig;
  last_briefing_at: string | null;
  last_briefing_data: Json | null;
  created_at: string;
  updated_at: string;
  // Mission Mode fields
  active_mission_mode: MissionMode;
  mission_mode_config: MissionModeConfig;
  mission_mode_activated_at: string | null;
}

export interface StationWidget {
  id: string;
  station_id: string;
  widget_type: string;
  zone: StationZone;
  position: number;
  config: Json;
  size: WidgetSize;
  is_visible: boolean;
  collapsed: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// QUICKLINKS / GALAXIES
// ============================================================================

export interface QuicklinkGalaxy {
  id: string;
  user_id: string | null;
  workspace_id: string | null;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  position: number;
  visibility: QuicklinkVisibility;
  is_pinned: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  // Populated
  quicklinks?: Quicklink[];
}

export interface Quicklink {
  id: string;
  galaxy_id: string;
  label: string;
  url: string;
  description: string | null;
  icon: string | null;
  favicon_url: string | null;
  color: string | null;
  position: number;
  is_pinned: boolean;
  badge_source: string | null;
  badge_count: number | null;
  badge_updated_at: string | null;
  required_roles: string[];
  click_count: number;
  last_clicked_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// BROADCASTS
// ============================================================================

export interface Broadcast {
  id: string;
  workspace_id: string;
  title: string;
  body: string;
  priority: BroadcastPriority;
  target_roles: string[];
  target_user_ids: string[];
  status: BroadcastStatus;
  publish_at: string | null;
  expires_at: string | null;
  requires_acknowledgement: boolean;
  acknowledgement_deadline: string | null;
  attachments: Json;
  action_url: string | null;
  action_label: string | null;
  view_count: number;
  acknowledgement_count: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  // Computed
  is_acknowledged?: boolean;
}

export interface BroadcastAcknowledgement {
  broadcast_id: string;
  user_id: string;
  acknowledged_at: string;
}

// ============================================================================
// INTEGRATIONS
// ============================================================================

export interface IntegrationConnection {
  id: string;
  workspace_id: string;
  name: string;
  provider: string;
  level: IntegrationLevel;
  config: Json;
  is_enabled: boolean;
  last_sync_at: string | null;
  sync_status: "idle" | "syncing" | "success" | "error";
  sync_error: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface IntegrationSignal {
  id: string;
  connection_id: string;
  signal_type: string;
  data: Json;
  fetched_at: string;
  expires_at: string;
}

// ============================================================================
// ROLE TEMPLATES
// ============================================================================

export interface RoleTemplate {
  id: string;
  role: StationRole;
  name: string;
  description: string | null;
  default_layout: LayoutConfig;
  default_galaxies: Json;
  default_widgets: Json;
  icon: string;
  color: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// RITUALS
// ============================================================================

export interface ChecklistItem {
  id: string;
  label: string;
  description?: string;
  required?: boolean;
}

export interface OrbitRitual {
  id: string;
  workspace_id: string;
  name: string;
  description: string | null;
  ritual_type: RitualType;
  checklist_items: ChecklistItem[];
  schedule: Json | null;
  target_roles: string[];
  is_enabled: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface RitualCompletion {
  id: string;
  ritual_id: string;
  user_id: string;
  completed_items: string[];
  notes: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
}

// ============================================================================
// MISSION BRIEFING
// ============================================================================

export interface MissionBriefingData {
  date: string;
  summary?: string;
  tasks: {
    overdue: number;
    dueToday: number;
    upcoming: number;
    items: BriefingTaskItem[];
  };
  risks: {
    count: number;
    items: BriefingRiskItem[];
  };
  approvals: {
    count: number;
    items: BriefingApprovalItem[];
  };
  waitingOn: {
    count: number;
    items: BriefingWaitingItem[];
  };
  mentions: {
    unread: number;
  };
}

export interface BriefingTaskItem {
  id: string;
  name: string;
  board_name: string;
  due_date: string | null;
  status: string;
  priority?: string;
}

export interface BriefingRiskItem {
  id: string;
  type: "overdue" | "blocked" | "stale" | "deadline";
  name: string;
  reason: string;
  severity: "high" | "medium" | "low";
}

export interface BriefingApprovalItem {
  id: string;
  type: string;
  name: string;
  requested_by: string;
  requested_at: string;
}

export interface BriefingWaitingItem {
  id: string;
  name: string;
  waiting_for: string;
  since: string;
}

// ============================================================================
// WIDGET DEFINITIONS
// ============================================================================

export type WidgetType = 
  | "task_list"
  | "ticket_queue"
  | "lead_inbox"
  | "approval_queue"
  | "exception_alerts"
  | "incident_feed"
  | "system_health"
  | "kpi_dashboard"
  | "team_workload"
  | "broadcast_console"
  | "pipeline_summary"
  | "sla_timer"
  | "quick_actions"
  | "calendar_preview"
  | "recent_activity"
  | "mentions_feed"
  | "pinned_links";

export interface WidgetDefinition {
  type: WidgetType;
  name: string;
  description: string;
  icon: string;
  defaultSize: WidgetSize;
  allowedZones: StationZone[];
  configSchema?: Json;
}

export const WIDGET_DEFINITIONS: Record<WidgetType, WidgetDefinition> = {
  task_list: {
    type: "task_list",
    name: "My Tasks",
    description: "Your assigned tasks and to-dos",
    icon: "check-square",
    defaultSize: "medium",
    allowedZones: ["myWork", "queues"],
  },
  ticket_queue: {
    type: "ticket_queue",
    name: "Ticket Queue",
    description: "Support tickets awaiting action",
    icon: "ticket",
    defaultSize: "large",
    allowedZones: ["queues"],
  },
  lead_inbox: {
    type: "lead_inbox",
    name: "Lead Inbox",
    description: "New and assigned leads",
    icon: "inbox",
    defaultSize: "large",
    allowedZones: ["queues"],
  },
  approval_queue: {
    type: "approval_queue",
    name: "Approvals",
    description: "Items awaiting your approval",
    icon: "check-circle",
    defaultSize: "medium",
    allowedZones: ["queues", "myWork"],
  },
  exception_alerts: {
    type: "exception_alerts",
    name: "Exceptions",
    description: "Billing and processing exceptions",
    icon: "alert-triangle",
    defaultSize: "medium",
    allowedZones: ["alerts"],
  },
  incident_feed: {
    type: "incident_feed",
    name: "Incidents",
    description: "Active incidents and outages",
    icon: "alert-octagon",
    defaultSize: "medium",
    allowedZones: ["alerts"],
  },
  system_health: {
    type: "system_health",
    name: "System Health",
    description: "Service status overview",
    icon: "activity",
    defaultSize: "medium",
    allowedZones: ["briefing"],
  },
  kpi_dashboard: {
    type: "kpi_dashboard",
    name: "KPI Dashboard",
    description: "Key performance indicators",
    icon: "bar-chart",
    defaultSize: "large",
    allowedZones: ["briefing"],
  },
  team_workload: {
    type: "team_workload",
    name: "Team Workload",
    description: "Team capacity and assignments",
    icon: "users",
    defaultSize: "medium",
    allowedZones: ["queues", "briefing"],
  },
  broadcast_console: {
    type: "broadcast_console",
    name: "Broadcast Console",
    description: "Send announcements to team",
    icon: "megaphone",
    defaultSize: "medium",
    allowedZones: ["alerts"],
  },
  pipeline_summary: {
    type: "pipeline_summary",
    name: "Pipeline Summary",
    description: "Sales pipeline overview",
    icon: "trending-up",
    defaultSize: "medium",
    allowedZones: ["briefing"],
  },
  sla_timer: {
    type: "sla_timer",
    name: "SLA Timers",
    description: "Track response time goals",
    icon: "clock",
    defaultSize: "small",
    allowedZones: ["alerts"],
  },
  quick_actions: {
    type: "quick_actions",
    name: "Quick Actions",
    description: "Frequently used actions",
    icon: "zap",
    defaultSize: "small",
    allowedZones: ["tools", "myWork"],
  },
  calendar_preview: {
    type: "calendar_preview",
    name: "Calendar",
    description: "Upcoming events and meetings",
    icon: "calendar",
    defaultSize: "medium",
    allowedZones: ["briefing", "myWork"],
  },
  recent_activity: {
    type: "recent_activity",
    name: "Recent Activity",
    description: "Latest updates in your workspace",
    icon: "activity",
    defaultSize: "medium",
    allowedZones: ["alerts"],
  },
  mentions_feed: {
    type: "mentions_feed",
    name: "Mentions",
    description: "Messages and comments mentioning you",
    icon: "at-sign",
    defaultSize: "medium",
    allowedZones: ["alerts"],
  },
  pinned_links: {
    type: "pinned_links",
    name: "Pinned Links",
    description: "Quick access to favorite links",
    icon: "link",
    defaultSize: "small",
    allowedZones: ["tools"],
  },
};

