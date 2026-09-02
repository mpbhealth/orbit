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
      { target: "board-views", title: "Kanban is a view", body: "Same items as the table. Switch back anytime from this bar." },
      { target: "command-dock", title: "Add without leaving", body: "Press N to Quick Add a card onto this board." },
    ],
  },
  {
    id: "boards.calendar",
    routeHint: "calendar",
    steps: [
      { target: "board-views", title: "Calendar view", body: "Due dates from this board land on the grid." },
    ],
  },
  {
    id: "boards.timeline",
    routeHint: "timeline",
    steps: [
      { target: "board-views", title: "Timeline view", body: "Date ranges and dependencies show as bars." },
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
];

export function getTour(id: string): PageTourDef | undefined {
  return TOURS.find((tour) => tour.id === id);
}
