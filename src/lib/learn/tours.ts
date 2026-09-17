import type { PageTourDef } from "./types";

export const TOURS: PageTourDef[] = [
  {
    id: "welcome.station-dock",
    routeHint: "station",
    steps: [
      { target: "station-header", title: "This is your Station", body: "Start the day here. The date, role, and mission mode sit in this header." },
      { target: "mission-briefing", title: "Mission briefing", body: "Overdue, due today, approvals, and mentions. Click a card to expand the list." },
      { target: "station-alerts", title: "Alerts & mentions", body: "Things that need a look — assignments, @mentions, and SLA warnings." },
      { target: "station-queues", title: "Queues", body: "Incoming work from tools and tickets. Counts stay sample data until an integration is connected." },
      { target: "station-work", title: "My Work", body: "Items assigned to you. The same list lives under My Work in the sidebar." },
      { target: "command-dock", title: "Command Dock", body: "Jump anywhere, Quick Add, search (⌘K), or press / for commands." },
    ],
  },
  {
    id: "boards.table",
    routeHint: "boards",
    steps: [
      { target: "board-views", title: "View switcher", body: "Same items, different shapes: table, kanban, calendar, timeline, chart, workload." },
      { target: "board-filters", title: "Filter and sort", body: "Narrow the table, then save the setup as a view from the toolbar." },
      { target: "board-add-item", title: "Add an item", body: "Type a name on the last row of a group, or press N for Quick Add." },
      { target: "item-drawer-trigger", title: "Open the drawer", body: "Use the open control on a row to see assignee, due date, comments, and subitems." },
      { target: "command-dock", title: "Quick Add from the dock", body: "Press N or tap + to create an item without leaving the board." },
    ],
  },
  {
    id: "my-work.inbox",
    routeHint: "my-work",
    steps: [
      { target: "mywork-tabs", title: "Triage tabs", body: "All, Today, Overdue, Upcoming, Completed, and Mentioned." },
      { target: "mywork-overdue", title: "Overdue first", body: "If anything is late, start here. Opening a row jumps to its board." },
      { target: "nav-my-work", title: "Always one click away", body: "My Work does not need a workspace selected." },
    ],
  },
  {
    id: "boards.kanban",
    routeHint: "kanban",
    steps: [
      { target: "board-views", title: "Kanban is a view", body: "Same items as the table. Switch back anytime from this bar.", mondayHint: "monday.com Kanban." },
      { target: "board-filters", title: "Same filters", body: "Filters apply to cards too. Status columns are the board’s status values." },
      { target: "item-drawer-trigger", title: "Open a card", body: "Click a card to open the same item drawer as table view." },
      { target: "command-dock", title: "Add without leaving", body: "Press N to Quick Add a card onto this board." },
    ],
  },
  {
    id: "boards.calendar",
    routeHint: "calendar",
    steps: [
      { target: "board-views", title: "Calendar view", body: "Due dates from this board land on the grid.", mondayHint: "monday.com calendar view." },
      { target: "item-drawer-trigger", title: "Edit from an event", body: "Click an event to change dates and owners in the drawer." },
    ],
  },
  {
    id: "boards.timeline",
    routeHint: "timeline",
    steps: [
      { target: "board-views", title: "Timeline view", body: "Date ranges and dependencies show as bars.", mondayHint: "monday.com Timeline / Gantt." },
      { target: "item-drawer-trigger", title: "Set blockers", body: "Open the drawer to set dependencies. Blocked items show on hover." },
    ],
  },
  {
    id: "boards.views",
    routeHint: "saved-views",
    steps: [
      { target: "saved-views", title: "Saved views library", body: "Open a preset to restore filters and layout on its board." },
    ],
  },
  {
    id: "notifications.inbox",
    routeHint: "notifications",
    steps: [
      { target: "notifications-inbox", title: "Your inbox", body: "Assignments, mentions, and system events. Mark all when you are caught up." },
    ],
  },
  {
    id: "announce.read",
    routeHint: "announcements",
    steps: [
      { target: "announcements-list", title: "Announcements", body: "Workspace broadcasts from admins. Acknowledge so they leave the banner." },
    ],
  },
  {
    id: "quicklinks.galaxy",
    routeHint: "quicklinks",
    steps: [
      { target: "quicklinks-page", title: "Galaxies", body: "Group tools into galaxies, pin favorites, and open them from the dock." },
    ],
  },
  {
    id: "calendar.workspace",
    routeHint: "/calendar",
    steps: [
      { target: "workspace-calendar", title: "Workspace calendar", body: "Due dates across boards in this workspace, not just one board." },
    ],
  },
  {
    id: "os.quickadd",
    routeHint: "station",
    steps: [
      { target: "command-dock", title: "Quick Add", body: "Press N or tap + to create an item from any page." },
    ],
  },
  {
    id: "focus.mode",
    routeHint: "station",
    steps: [
      { target: "command-dock", title: "Focus from the dock", body: "Press F to open the Focus panel. Pair it with Station mission modes." },
    ],
  },
  {
    id: "messages.channels",
    routeHint: "messages",
    steps: [
      { target: "messages-page", title: "Channels", body: "Pick a channel and send a message. Presence shows who is here." },
    ],
  },
  {
    id: "automations.builder",
    routeHint: "automations",
    steps: [
      { target: "automations-page", title: "Automations", body: "Trigger → action → run history. Start with one rule, then add more." },
    ],
  },
  {
    id: "migrate.import",
    routeHint: "import",
    steps: [
      { target: "import-page", title: "Import from monday.com", body: "Upload an Excel, CSV, or zip dump, or paste a one-time API token.", mondayHint: "Export from monday.com, then land here." },
      { target: "command-dock", title: "After import", body: "Open Boards from the dock and work the new items like any other board." },
    ],
  },
  {
    id: "docs.workspace",
    routeHint: "docs",
    steps: [
      { target: "docs-page", title: "Workspace docs", body: "Create a shared note. Last save wins if two people edit.", mondayHint: "monday.com Workdocs." },
    ],
  },
  {
    id: "boards.recycle",
    routeHint: "recycle-bin",
    steps: [
      { target: "recycle-bin-page", title: "Recycle bin", body: "Restore boards or items, or purge them permanently." },
    ],
  },
  {
    id: "boards.permissions",
    routeHint: "boards",
    steps: [
      { target: "board-views", title: "Board settings", body: "Open board settings for People, visibility, guests, and share links.", mondayHint: "monday.com board permissions." },
    ],
  },
  {
    id: "boards.item-files",
    routeHint: "boards",
    steps: [
      { target: "item-drawer-trigger", title: "Open the drawer", body: "Files, activity, time, and mail links live on drawer tabs." },
      { target: "item-drawer", title: "Drawer tabs", body: "Details, Time, Comments, Files, and Activity." },
    ],
  },
  {
    id: "mail.inbox",
    routeHint: "mail",
    steps: [
      { target: "mail-page", title: "Connected mail", body: "Outlook reads the inbox. Connect accounts under Settings → Inbox." },
    ],
  },
  {
    id: "os.inbox",
    routeHint: "station",
    steps: [
      { target: "command-dock", title: "Universal Inbox", body: "Press U for mentions, assignments, approvals, tickets, and leads." },
    ],
  },
  {
    id: "os.queues",
    routeHint: "station",
    steps: [
      { target: "station-queues", title: "Queues", body: "Incoming work from tools. Sample data until integrations connect." },
      { target: "command-dock", title: "Dock overlay", body: "Press Q to open the same queues without leaving the page." },
    ],
  },
  {
    id: "os.copilot",
    routeHint: "station",
    steps: [
      { target: "command-dock", title: "Orbit", body: "⌥⌘K opens Orbit. Overdue work is answered from the boards even without API keys." },
    ],
  },
  {
    id: "admin.settings",
    routeHint: "settings",
    steps: [
      { target: "settings-page", title: "Workspace settings", body: "General, Inbox, Dock, Members, and Danger. Training mode is a practice workspace — not Learn mode." },
    ],
  },
  {
    id: "dashboard.kpis",
    routeHint: "dashboard",
    steps: [
      { target: "dashboard-page", title: "Dashboard", body: "KPI cards should reconcile with board filters. Drill through to lists." },
    ],
  },
  {
    id: "templates.gallery",
    routeHint: "templates",
    steps: [
      { target: "templates-page", title: "Templates", body: "Create a board from a template. It is a real board after that." },
    ],
  },
  {
    id: "announce.write",
    routeHint: "broadcasts",
    steps: [
      { target: "broadcasts-page", title: "Publish a broadcast", body: "Set priority and whether acknowledgement is required." },
    ],
  },
  {
    id: "admin.tools",
    routeHint: "admin/tools",
    steps: [
      { target: "admin-tools-page", title: "Tools registry", body: "Register external tools so Station and Queues can show badges." },
    ],
  },
  {
    id: "admin.integrations",
    routeHint: "admin/integrations",
    steps: [
      { target: "admin-integrations-page", title: "Integrations", body: "Connect signal endpoints. Queues light up when a connection is healthy." },
    ],
  },
  {
    id: "admin.webhooks",
    routeHint: "webhooks",
    steps: [
      { target: "webhooks-page", title: "Webhooks", body: "Subscribe to events and read delivery logs." },
    ],
  },
  {
    id: "profile.account",
    routeHint: "profile",
    steps: [
      { target: "profile-page", title: "Your profile", body: "Name and avatar. Workspace roles live under Settings → Members." },
    ],
  },
  {
    id: "boards.forms",
    routeHint: "forms",
    steps: [
      { target: "board-views", title: "Forms view", body: "Map fields to columns and share the public /forms/ link." },
    ],
  },
  {
    id: "boards.chart",
    routeHint: "chart",
    steps: [
      { target: "board-views", title: "Chart and workload", body: "Status mix and assignee load for this board." },
    ],
  },
];

export function getTour(id: string): PageTourDef | undefined {
  return TOURS.find((tour) => tour.id === id);
}
