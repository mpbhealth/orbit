export const ARYX_SUPPORT_SOURCE = "aryx_support";
export const SOFTWARE_DEV_TEMPLATE_KIND = "software_development";
export const SOFTWARE_DEV_TEMPLATE_NAME = "Software Development";

export const SUPPORT_INTAKE_DEFAULT_URL =
  "https://hhikjgrttgnvojtunmla.supabase.co/functions/v1/external-ticket-intake";

export const SOFTWARE_DEV_COLUMN = {
  requestType: "request_type",
  targetSystem: "target_system",
  department: "department",
  priority: "priority",
  person: "person",
  due: "due",
  justification: "justification",
  supportTicket: "support_ticket",
} as const;

export const DEV_REQUEST_SUBTYPES = [
  "New Feature",
  "Enhancement",
  "Bug Fix",
  "Website Update",
  "Integration / API",
  "Automation / Workflow",
  "Report / Dashboard",
  "Data / Migration",
  "Other",
] as const;

export const TARGET_SYSTEMS = [
  "CRM",
  "ITSTS Portal",
  "SaudeMAX Website",
  "e123",
  "Advisor Portal",
  "Member Portal",
  "Marketing Site",
  "Internal Tooling",
  "Orbit",
  "Other",
] as const;

export const REQUESTING_DEPARTMENTS = [
  "Marketing",
  "Sales",
  "Operations",
  "Accounting",
  "Enrollment",
  "Member Support",
  "Advisor Support",
  "IT",
  "Executive",
  "Other",
] as const;

export const SUPPORT_PRIORITIES = [
  { id: "low", label: "Low", color: "#6b7280" },
  { id: "medium", label: "Medium", color: "#f59e0b" },
  { id: "high", label: "High", color: "#f97316" },
  { id: "urgent", label: "Urgent", color: "#ef4444" },
] as const;

export type SupportSyncResult =
  | { status: "opened"; ticket: SupportTicketRef }
  | { status: "exists"; ticket: SupportTicketRef }
  | {
      status: "skipped";
      reason: "not_configured" | "not_support_board" | "no_assignee" | "guest" | "no_email";
    }
  | { status: "failed"; reason: string };

export type SupportTicketRef = {
  ticket_id: string;
  ticket_number: string | number | null;
  url: string;
};

export type SoftwareRequestFields = {
  subtype?: string;
  target_system?: string;
  department?: string;
  justification?: string;
  needed_by?: string;
};

export type SoftwareSupportPayload = {
  subject: string;
  description: string;
  priority: string;
  requester_email: string;
  requester_name?: string;
  assignee_email?: string;
  software_request: SoftwareRequestFields;
  source: {
    provider: "orbit";
    external_id: string;
    external_url?: string;
  };
};
