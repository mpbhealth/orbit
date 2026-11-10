import { ARYX_BRAND } from "@/lib/aryx-brand";

export const NAV = [
  { href: "#problem", label: "Why Orbit" },
  { href: "#product", label: "Product" },
  { href: "#workflow", label: "How it works" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
] as const;

export const PROOFS = [
  "Station, boards, and inbox in one login",
  "Automations on the same items",
  "Shared ARYX sign-in",
] as const;

export const MARQUEE = [
  "Station",
  "Command Dock",
  "Kanban",
  "Table",
  "Calendar",
  "Timeline",
  "Chart",
  "Workload",
  "Inbox",
  "Mentions",
  "My Work",
  "Automations",
  "Quick Add",
  "Focus mode",
  "Docs",
  "Forms",
  "Templates",
  "Messages",
  "Quicklinks",
  "Webhooks",
  "Saved views",
  "Broadcasts",
] as const;

export const PROBLEM_CARDS = [
  { title: "Status.xlsx", detail: "Last edited by who?" },
  { title: "Launch thread", detail: "Owners buried in replies" },
  { title: "Separate calendar", detail: "Another login" },
  { title: "Who owns this?", detail: "Lost in chat" },
  { title: "Rules somewhere else", detail: "They never fire" },
] as const;

export const BENEFITS = [
  {
    title: "Open on the briefing",
    body: "Station starts the day with due work, mentions, and the links your role actually needs.",
  },
  {
    title: "Catch work before it stalls",
    body: "Overdue items, mentions, and automations show up on Station and in My Work before a week disappears.",
  },
  {
    title: "One item, every view",
    body: "Kanban, table, calendar, timeline, chart, and workload all read the same rows.",
  },
  {
    title: "Jump without losing the page",
    body: "The Command Dock, search, and slash commands stay with you from Station to the board.",
  },
] as const;

export const COMPARE = [
  {
    area: "Brief",
    usual: "A dashboard nobody opens",
    orbit: "Station: due work, mentions, and role links",
  },
  {
    area: "Work",
    usual: "A board in one tool, chat in another",
    orbit: "Comments, assignees, and status on the same item",
  },
  {
    area: "Schedule",
    usual: "A separate calendar and login",
    orbit: "Calendar and timeline on the same dates",
  },
  {
    area: "Follow-through",
    usual: "Rules living in another product",
    orbit: "Automations on status, due dates, and new items",
  },
  {
    area: "Next step",
    usual: "Hunt the menu",
    orbit: "Command Dock, search, and My Work",
  },
] as const;

export const STEPS = [
  {
    n: "01",
    title: "Brief",
    summary: "See what needs you before you open a board.",
    points: [
      "A morning briefing for overdue work, items due today, and mentions",
      "My Work lists only what is assigned to you, including across workspaces",
      "Role templates seed Station for Concierge, Sales, Accounting, IT, Leadership, or a custom layout",
    ],
  },
  {
    n: "02",
    title: "Run",
    summary: "Do the work on the item, not in a side document.",
    points: [
      "Table, kanban, calendar, timeline, chart, and workload read the same items",
      "The item drawer holds assignee, dates, dependencies, comments, and subitems",
      "Public forms turn a submission into a board item you triage like any other row",
    ],
  },
  {
    n: "03",
    title: "Automate",
    summary: "Let the repeatable moves happen on their own.",
    points: [
      "Triggers for status, due date, item created, assignee, and mention",
      "Actions that assign, notify, move, set a column, set a due date, or comment",
      "Due-date rules run on a schedule, and each run is kept in history",
    ],
  },
  {
    n: "04",
    title: "Hand off",
    summary: "Leave the next person with the item, not a thread.",
    points: [
      "Mentions land in notifications and in My Work",
      "The workspace calendar shows dates across boards, and editing a date updates the row",
      "Messages are for discussion. Owners and decisions stay on the board item",
    ],
  },
] as const;

export const ROLES = [
  { name: "Concierge", detail: "Queues and knowledge-base links" },
  { name: "Sales", detail: "Lead inbox and follow-up reminders" },
  { name: "Accounting", detail: "Billing tasks and exception alerts" },
  { name: "IT", detail: "Incidents and the tools that role pins" },
  { name: "Leadership", detail: "Workload, KPIs, and broadcasts" },
  { name: "Custom", detail: "A blank Station you build up" },
] as const;

export const TEAM_POINTS = [
  {
    title: "A workspace per team",
    body: "Boards, inbox, automations, and docs stay inside the workspace you are in. Switch workspaces without mixing them.",
  },
  {
    title: "A Station per person",
    body: "Each member gets their own Station on first visit. Role templates seed the layout and a starter set of quicklinks.",
  },
  {
    title: "Roles you can change",
    body: "Owner, admin, member, and viewer. Invite people who already have an ARYX account, and remove access when they leave.",
  },
  {
    title: "A smaller dock for guests",
    body: "Guests see boards, My Work, Learn, search, and inbox. The rest of the dock stays with members.",
  },
] as const;

export const INTEGRATION_GROUPS = [
  {
    label: "ARYX",
    items: ["Accounts", "CRM", "EnrollFlow", "AdvisorIQ"],
  },
  {
    label: "In the workspace",
    items: ["Signal endpoints", "Outbound webhooks", "Quicklinks", "Intake forms", "Monday import"],
  },
] as const;

export const SECURITY = [
  {
    title: "The workspace stays the boundary",
    body: "Membership is checked on the server before a write. Row-level security keeps rows inside the workspaces a person belongs to.",
  },
  {
    title: "Access you can take back",
    body: "Owner, admin, member, and viewer. Admins invite people who already have an account and can remove them when they leave.",
  },
  {
    title: "Sensitive moves are logged",
    body: "Workspace, member, board, and automation changes are written to the audit log. Guests never see the full dock.",
  },
] as const;

export const PLANS = [
  {
    name: "Starter",
    price: "$29",
    period: "/seat/month",
    desc: "For small teams getting boards and Station live",
    features: ["Up to 8 seats", "Boards and Station", "Inbox and calendar", "Basic automations", "Email support"],
    cta: "Start free trial",
    highlighted: false,
    href: "/signup",
    external: false,
  },
  {
    name: "Professional",
    price: "$79",
    period: "/seat/month",
    desc: "For operators who need the full command surface",
    features: [
      "Unlimited seats",
      "AI Copilot",
      "Advanced automations",
      "Quicklinks and role packs",
      "Realtime collaboration",
      "Priority support",
    ],
    cta: "Start free trial",
    highlighted: true,
    href: "/signup",
    external: false,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    desc: "For organizations that already run on ARYX",
    features: [
      "Everything in Professional",
      "SSO and audit exports",
      "Dedicated onboarding",
      "Workspace provisioning",
      "BAA available",
    ],
    cta: "Talk to sales",
    highlighted: false,
    href: ARYX_BRAND.legal.contact,
    external: true,
  },
] as const;

export const FAQ = [
  {
    q: "What is ARYX Orbit?",
    a: "Orbit is the project workspace in the ARYX family. Station, boards, inbox, calendar, and automations live in one place, on the same sign-in as CRM, EnrollFlow, and AdvisorIQ.",
  },
  {
    q: "Who is it for?",
    a: "Operators and the teams around them. A workspace holds the shared work. Each person gets a Station, and a role template can start that Station as Concierge, Sales, Accounting, IT, Leadership, or a custom layout.",
  },
  {
    q: "What is Station, and what is the Command Dock?",
    a: "Station is the personal command center: a briefing, due work, mentions, and the links your role needs. The Command Dock stays on the page and jumps to boards, inbox, calendar, and automations. It also opens Quick Add, search, Focus, and the Orbit assistant.",
  },
  {
    q: "Do the board views share the same items?",
    a: "Yes. Table, kanban, calendar, timeline, chart, and workload read the same items. A status change on the kanban board, or a date change on the calendar, updates that item. Saved views store filters and sorts for a board.",
  },
  {
    q: "What can automations do?",
    a: "A rule can run when a status changes, a due date approaches, an item is created, an assignee changes, or someone is mentioned. Actions can assign a person, notify them, move the item, set a column, set a due date, or post a comment. Due-date rules are checked on a schedule, and History keeps each run.",
  },
  {
    q: "How does sign-in work?",
    a: "Orbit uses the shared ARYX identity. Sign-in goes through accounts.aryx.pro, so the same account can open Orbit beside CRM, EnrollFlow, and AdvisorIQ.",
  },
  {
    q: "How is a workspace kept separate?",
    a: "Server actions require an active workspace member before they write, and database policies scope rows to that membership. Roles are owner, admin, member, and viewer. Guests only get boards, My Work, Learn, search, and inbox on the dock.",
  },
  {
    q: "How much does it cost?",
    a: "Starter is $29 per seat per month, up to 8 seats, with boards and Station, inbox and calendar, basic automations, and email support. Professional is $79 per seat per month with unlimited seats, AI Copilot, advanced automations, quicklinks and role packs, realtime collaboration, and priority support. Enterprise is custom: everything in Professional, plus SSO and audit exports, dedicated onboarding, workspace provisioning, and a BAA available.",
  },
  {
    q: "How do we get started?",
    a: "Create an account and open a workspace, then pick a role so Station is not empty. If your organization already runs on ARYX, talk to sales and we can provision the workspace with you.",
  },
] as const;

export const ECOSYSTEM = ARYX_BRAND.ecosystem;
