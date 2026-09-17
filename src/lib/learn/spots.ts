import type { LearnSpotDef } from "./types";

export const SPOTS: LearnSpotDef[] = [
  // Shell
  { id: "nav.station", title: "Station", body: "Your daily command center — briefing, alerts, queues, and My Work.", mondayHint: "Closest to monday.com’s homepage plus My Work widgets.", lessonId: "station.overview", tourTarget: "nav-station", global: true },
  { id: "nav.my-work", title: "My Work", body: "Every item assigned to you across workspaces.", mondayHint: "Same job as monday.com My Work.", lessonId: "mywork.inbox", tourTarget: "nav-my-work", global: true },
  { id: "nav.boards", title: "Boards", body: "Shared work lives on boards. Open the gallery to create or import.", mondayHint: "monday.com boards and folders.", lessonId: "boards.table", tourTarget: "nav-boards", global: true },
  { id: "nav.docs", title: "Docs", body: "Shared workspace notes. Last save wins if two people edit.", mondayHint: "Basic monday.com Workdocs.", lessonId: "docs.workspace", pathHint: "/docs" },
  { id: "nav.recycle", title: "Recycle Bin", body: "Restore or permanently delete boards and items.", mondayHint: "monday.com trash / recycle bin.", lessonId: "boards.recycle", pathHint: "/recycle-bin" },
  { id: "nav.notifications", title: "Notifications", body: "Assignments, mentions, and system events.", mondayHint: "monday.com notifications inbox.", lessonId: "notifications.inbox", global: true },
  { id: "nav.announcements", title: "Announcements", body: "Workspace broadcasts. Acknowledge required notices so they leave the Station banner.", mondayHint: "Closer to an update center than a monday.com update thread.", lessonId: "announce.read", pathHint: "/announcements" },
  { id: "nav.messages", title: "Messages", body: "Channels for the workspace, including board-linked rooms.", mondayHint: "Team chat, not item updates — put owners on the board.", lessonId: "messages.channels", pathHint: "/messages" },
  { id: "nav.mail", title: "Mail", body: "Connected Outlook inbox and Gmail send.", mondayHint: "Email integration, not a monday.com column.", lessonId: "mail.inbox", pathHint: "/mail" },
  { id: "nav.quicklinks", title: "Quicklinks", body: "Pin tools into galaxies and open them from Station or the dock.", mondayHint: "Like monday.com dashboards of links, scoped to your role.", lessonId: "quicklinks.galaxy", pathHint: "/quicklinks" },
  { id: "nav.dashboard", title: "Dashboard", body: "Workspace KPIs that should reconcile with board filters.", mondayHint: "monday.com dashboards — drill through to lists, do not treat this as a second source of truth.", lessonId: "dashboard.kpis", pathHint: "/dashboard" },
  { id: "nav.saved-views", title: "Saved Views", body: "Library of filter, sort, and layout presets.", mondayHint: "monday.com saved views / board views.", lessonId: "boards.views", pathHint: "/saved-views" },
  { id: "nav.automations", title: "Automations", body: "If this happens, then assign, notify, or move the item.", mondayHint: "monday.com automations.", lessonId: "automations.builder", pathHint: "/automations" },
  { id: "nav.calendar", title: "Calendar", body: "Due dates across every board in this workspace.", mondayHint: "Workspace calendar vs a single monday.com board calendar.", lessonId: "calendar.workspace", pathHint: "/calendar" },
  { id: "nav.templates", title: "Templates", body: "Spin up a board with columns and groups already set.", mondayHint: "monday.com board templates.", lessonId: "templates.gallery", pathHint: "/templates" },
  { id: "nav.import", title: "Import", body: "Bring monday.com boards in from a file dump or a one-time API token.", mondayHint: "This is the monday.com importer.", lessonId: "migrate.import", pathHint: "/import" },
  { id: "nav.broadcasts", title: "Broadcasts", body: "Admins publish workspace-wide notices here.", mondayHint: "There is no monday.com equivalent — this is leadership comms.", lessonId: "announce.write", pathHint: "/admin/broadcasts" },
  { id: "nav.tools", title: "Tools Registry", body: "Register external tools so Station and Queues can show badges.", lessonId: "admin.tools", pathHint: "/admin/tools" },
  { id: "nav.integrations", title: "Integrations", body: "Connect signal endpoints so Station queues show live counts.", mondayHint: "monday.com integrations / apps.", lessonId: "admin.integrations", pathHint: "/admin/integrations" },
  { id: "nav.webhooks", title: "Webhooks", body: "Send workspace events to other systems. Hidden from the main sidebar on purpose.", lessonId: "admin.webhooks", pathHint: "/webhooks" },
  { id: "nav.settings", title: "Settings", body: "Rename the workspace, manage members, inbox, dock, and danger zone.", mondayHint: "Workspace admin, like monday.com workspace settings.", lessonId: "admin.settings", pathHint: "/settings" },
  { id: "nav.learn", title: "Learn", body: "Open the Learning Center. Progress saves to your account.", lessonId: "start.welcome", global: true },
  { id: "header.learn-mode", title: "Learn mode", body: "Turn this on to hover any highlighted control and see how it is used.", lessonId: "start.welcome", global: true },
  { id: "header.help-beacon", title: "Page help", body: "Explain this page, open the lesson, or start a page tour.", lessonId: "start.welcome", global: true },
  { id: "header.notifications", title: "Notification bell", body: "The same inbox as Notifications. Unread counts should match Station mentions.", mondayHint: "monday.com bell.", lessonId: "notifications.inbox", global: true },

  // Dock
  { id: "os.dock-station", title: "Dock: Station", body: "Jump to Station from any page. Shortcut G then S.", lessonId: "os.dock", tourTarget: "command-dock", global: true },
  { id: "os.quickadd", title: "Quick Add", body: "Press N or tap + to create an item without leaving the page.", mondayHint: "Faster than opening a monday.com board to add a pulse.", lessonId: "os.quickadd", tourTarget: "command-dock", global: true },
  { id: "os.inbox", title: "Universal Inbox", body: "Triage mentions, assignments, approvals, tickets, and leads in one overlay. Press U.", mondayHint: "A combined inbox — not a monday.com board.", lessonId: "os.inbox", global: true },
  { id: "os.queues", title: "Queues", body: "Incoming work from connected tools. Press Q. Counts stay sample until an integration is live.", lessonId: "os.queues", global: true },
  { id: "os.quicklinks", title: "Dock: Quicklinks", body: "Open pinned galaxy links without leaving the page.", lessonId: "quicklinks.galaxy", global: true },
  { id: "os.messages", title: "Dock: Messages", body: "Go to workspace channels. Press M.", lessonId: "messages.channels", global: true },
  { id: "os.mentions", title: "Dock: Mentions", body: "Open Notifications. Press I.", lessonId: "notifications.inbox", global: true },
  { id: "os.mywork", title: "Dock: My Work", body: "Your assigned items. Shortcut G then W.", lessonId: "mywork.inbox", global: true },
  { id: "os.boards", title: "Dock: Boards", body: "Open the board gallery.", lessonId: "boards.table", global: true },
  { id: "os.automations", title: "Dock: Automations", body: "Open the rules builder. Press A.", lessonId: "automations.builder", global: true },
  { id: "os.search", title: "Search", body: "⌘K opens the palette. Search items, boards, lessons, and commands.", mondayHint: "Like monday.com search, plus Orbit commands.", lessonId: "os.dock", global: true },
  { id: "os.focus", title: "Focus mode", body: "Press F for a quiet list: today, overdue, or mentions.", lessonId: "focus.mode", global: true },
  { id: "os.copilot", title: "Orbit", body: "⌥⌘K opens Orbit. Overdue and My Work answers read the boards; open-ended chat needs API keys.", lessonId: "os.copilot", global: true },
  { id: "os.learn", title: "Dock: Learn", body: "Open the Learning Center. Shortcut G then H.", lessonId: "start.welcome", global: true },
  { id: "os.slash", title: "Slash commands", body: "Press / for typed commands like add, focus, and go-to.", lessonId: "os.dock", global: true },
  { id: "os.dock-settings", title: "Dock settings", body: "Change which actions sit on your Command Dock.", lessonId: "admin.settings-dock", global: true },

  // Station
  { id: "station.header", title: "Station header", body: "Role, date, and mission mode sit here. Start the day from this page.", lessonId: "station.overview", tourTarget: "station-header", pathHint: "/station" },
  { id: "station.mission-modes", title: "Mission modes", body: "Command, Focus, Triage, Leadership, and Deep Work change what Station emphasizes.", lessonId: "station.overview", pathHint: "/station" },
  { id: "station.briefing", title: "Mission briefing", body: "Overdue, due today, approvals, and mentions. Click a card to expand the list.", lessonId: "station.overview", tourTarget: "mission-briefing", pathHint: "/station" },
  { id: "station.alerts", title: "Alerts", body: "Assignments, @mentions, and SLA warnings that need a look.", lessonId: "station.overview", tourTarget: "station-alerts", pathHint: "/station" },
  { id: "station.queues", title: "Station queues", body: "Incoming work from tools and tickets. Sample data until integrations connect.", mondayHint: "Not a monday.com board — these are live signal queues.", lessonId: "os.queues", tourTarget: "station-queues", pathHint: "/station" },
  { id: "station.my-work", title: "Station My Work", body: "Items assigned to you. The same list lives under My Work in the sidebar.", mondayHint: "monday.com My Work widget.", lessonId: "mywork.inbox", tourTarget: "station-work", pathHint: "/station" },
  { id: "station.widgets", title: "Station widgets", body: "Role templates seed widgets: tickets, leads, pipeline, KPIs, workload.", lessonId: "station.widgets", pathHint: "/station" },
  { id: "station.settings", title: "Station settings", body: "Change your Station role and layout without leaving Station.", lessonId: "start.workspace", pathHint: "/station" },

  // Boards
  { id: "boards.views", title: "Board views", body: "Table, Kanban, Calendar, Timeline, Chart, Workload, and Forms all read the same items.", mondayHint: "Same view names as monday.com.", lessonId: "boards.table", tourTarget: "board-views", pathHint: "/boards/" },
  { id: "boards.filter", title: "Filter", body: "Narrow this board. Saving is a separate step — filters do not change the saved view until you save.", mondayHint: "monday.com board filters.", lessonId: "boards.table", tourTarget: "board-filters", pathHint: "/boards/" },
  { id: "boards.add-item", title: "Add an item", body: "Type a name on the last row of a group, or press N for Quick Add.", mondayHint: "Adding a pulse / item on monday.com.", lessonId: "boards.table", tourTarget: "board-add-item", pathHint: "/boards/" },
  { id: "boards.open-item", title: "Open the drawer", body: "Use the open control on a row. The name still edits inline.", mondayHint: "monday.com item page / updates pane.", lessonId: "boards.item", tourTarget: "item-drawer-trigger", pathHint: "/boards/" },
  { id: "boards.columns", title: "Columns", body: "Add, hide, resize, and restrict columns. New types include long text, file, formula, and connect.", mondayHint: "monday.com column types.", lessonId: "boards.columns", pathHint: "/boards/" },
  { id: "boards.kanban", title: "Kanban columns", body: "Each column is a status value. Drag a card to write the new status.", mondayHint: "monday.com Kanban view.", lessonId: "boards.kanban", pathHint: "/kanban" },
  { id: "boards.calendar-view", title: "Board calendar", body: "Items with a due or start date land on this grid.", mondayHint: "monday.com calendar view.", lessonId: "boards.calendar", pathHint: "/calendar" },
  { id: "boards.timeline-view", title: "Timeline", body: "Start and due dates draw bars. Dependencies show on hover.", mondayHint: "monday.com timeline / Gantt.", lessonId: "boards.timeline", pathHint: "/timeline" },
  { id: "boards.chart-view", title: "Chart", body: "Status and assignee breakdowns for this board.", mondayHint: "monday.com chart widget.", lessonId: "boards.chart", pathHint: "/chart" },
  { id: "boards.workload-view", title: "Workload", body: "Compare how much each person owns so you can rebalance.", mondayHint: "monday.com workload.", lessonId: "boards.chart", pathHint: "/workload" },
  { id: "boards.forms-view", title: "Forms", body: "Map fields to columns and share a public link. Submissions become items.", mondayHint: "monday.com WorkForms.", lessonId: "boards.forms", pathHint: "/forms" },
  { id: "boards.permissions", title: "Board people & sharing", body: "Board roles override workspace defaults. Guests and share links live in board settings.", mondayHint: "monday.com board permissions and guests.", lessonId: "boards.permissions", pathHint: "/boards/" },
  { id: "boards.csv", title: "CSV import / export", body: "Per-board CSV is separate from the Monday importer.", mondayHint: "monday.com Excel export / import.", lessonId: "boards.csv", pathHint: "/boards/" },

  // Item drawer
  { id: "item.drawer", title: "Item drawer", body: "Assignee, dates, comments, subitems, files, activity, and time in one place.", mondayHint: "monday.com item view + updates.", lessonId: "boards.item", tourTarget: "item-drawer" },
  { id: "item.comments", title: "Comments", body: "Type @name to notify someone. Mentions land in Notifications and My Work.", mondayHint: "monday.com updates on an item.", lessonId: "boards.item" },
  { id: "item.subitems", title: "Subitems", body: "Nested work on the same item. They stay on this board.", mondayHint: "monday.com subitems.", lessonId: "boards.item" },
  { id: "item.files", title: "Attachments", body: "Files on the item. They are not a separate monday.com file column unless you add one.", lessonId: "boards.item-files" },
  { id: "item.activity", title: "Activity", body: "Who changed what on this item.", mondayHint: "monday.com activity log.", lessonId: "boards.item-files" },
  { id: "item.time", title: "Time tracker", body: "Log time against this item.", mondayHint: "monday.com time tracking.", lessonId: "boards.item-files" },
  { id: "item.mail", title: "Mail links", body: "Link this item to a mail thread from the connected inbox.", lessonId: "boards.item-files" },

  // Work
  { id: "mywork.tabs", title: "My Work tabs", body: "Today, Overdue, Upcoming, Completed, and Mentioned slice the same assigned list.", mondayHint: "monday.com My Work filters.", lessonId: "mywork.inbox", tourTarget: "mywork-tabs", pathHint: "/my-work" },
  { id: "mywork.overdue", title: "Overdue", body: "Late work across every board you belong to. Start here when the list is long.", lessonId: "mywork.inbox", tourTarget: "mywork-overdue", pathHint: "/my-work" },
  { id: "notifications.inbox", title: "Inbox", body: "Assignments, mentions, and system events. Mark all when you are caught up.", lessonId: "notifications.inbox", tourTarget: "notifications-inbox", pathHint: "/notifications" },
  { id: "calendar.workspace", title: "Workspace calendar", body: "Due dates across boards. Changing a date here updates the board row.", lessonId: "calendar.workspace", tourTarget: "workspace-calendar", pathHint: "/calendar" },

  // Collab
  { id: "announce.list", title: "Announcements list", body: "Workspace broadcasts from admins. Acknowledge so they leave the Station banner.", lessonId: "announce.read", tourTarget: "announcements-list", pathHint: "/announcements" },
  { id: "announce.write", title: "Publish a broadcast", body: "Set priority and whether acknowledgement is required.", lessonId: "announce.write", pathHint: "/admin/broadcasts" },
  { id: "messages.channels", title: "Channels", body: "Public, private, or board-linked. Presence shows who is online.", lessonId: "messages.channels", tourTarget: "messages-page", pathHint: "/messages" },
  { id: "mail.list", title: "Mail threads", body: "Outlook read plus Gmail send when accounts are connected in Settings → Inbox.", lessonId: "mail.inbox", pathHint: "/mail" },
  { id: "quicklinks.page", title: "Galaxies", body: "Group links by team or system. Pin the daily ones for Station and the dock.", lessonId: "quicklinks.galaxy", tourTarget: "quicklinks-page", pathHint: "/quicklinks" },
  { id: "docs.list", title: "Docs", body: "Create a shared note. Open a row to edit. Last save wins.", mondayHint: "monday.com Workdocs, simpler.", lessonId: "docs.workspace", pathHint: "/docs" },
  { id: "docs.editor", title: "Doc editor", body: "Write the note. Share a doc URL with a board guest when needed.", lessonId: "docs.workspace", pathHint: "/docs/" },

  // Admin
  { id: "automations.page", title: "Automations", body: "Trigger → action → History. Start with one rule.", mondayHint: "monday.com automations.", lessonId: "automations.builder", tourTarget: "automations-page", pathHint: "/automations" },
  { id: "templates.gallery", title: "Template gallery", body: "Templates capture columns and groups. The new board is a real board.", lessonId: "templates.gallery", pathHint: "/templates" },
  { id: "dashboard.kpis", title: "Dashboard cards", body: "Overdue and status cards should match board filters. Drill through to lists.", lessonId: "dashboard.kpis", pathHint: "/dashboard" },
  { id: "saved-views.library", title: "Saved views library", body: "Open a preset to restore filters and layout on its board.", lessonId: "boards.views", tourTarget: "saved-views", pathHint: "/saved-views" },
  { id: "settings.general", title: "General settings", body: "Rename the workspace and toggle Training mode for a practice workspace.", lessonId: "admin.settings", pathHint: "/settings" },
  { id: "settings.inbox", title: "Inbox settings", body: "Connect Outlook or Gmail, notification prefs, and support intake.", lessonId: "admin.settings-inbox", pathHint: "/settings" },
  { id: "settings.dock", title: "Dock settings tab", body: "Choose Command Dock actions, icons, and order.", lessonId: "admin.settings-dock", pathHint: "/settings" },
  { id: "settings.members", title: "Members", body: "Invite people who already have Orbit accounts. Roles control admin surfaces.", mondayHint: "monday.com workspace members.", lessonId: "admin.settings", pathHint: "/settings" },
  { id: "admin.tools", title: "Tools registry", body: "URL, category, emoji, and optional signal keys.", lessonId: "admin.tools", pathHint: "/admin/tools" },
  { id: "admin.integrations", title: "Integrations", body: "Store the signals endpoint and refresh interval. Queues light up when healthy.", lessonId: "admin.integrations", pathHint: "/admin/integrations" },
  { id: "admin.webhooks", title: "Webhooks", body: "Admins add endpoints. Delivery logs show successes and failures.", lessonId: "admin.webhooks", pathHint: "/webhooks" },
  { id: "boards.recycle", title: "Recycle bin", body: "Restore boards or items, or purge them permanently.", mondayHint: "monday.com trash.", lessonId: "boards.recycle", pathHint: "/recycle-bin" },
  { id: "profile.account", title: "Profile", body: "Your name and avatar. Workspace membership is under Settings → Members.", lessonId: "profile.account", pathHint: "/profile" },

  // Migrate
  { id: "migrate.source", title: "Import source", body: "Upload a Monday Excel, CSV, or zip — or paste a one-time API token that is never stored.", mondayHint: "Export from monday.com, then land here.", lessonId: "migrate.import", pathHint: "/import" },
  { id: "migrate.preview", title: "Import preview", body: "Review boards and columns before commit. Owner or admin only.", lessonId: "migrate.import", pathHint: "/import" },
  { id: "forms.public", title: "Public form", body: "No Orbit account needed. Submissions become items on the mapped board.", mondayHint: "monday.com WorkForms public link.", lessonId: "forms.public", pathHint: "/forms/" },
  { id: "join.share", title: "Share / guest invite", body: "Shareable board links and guest tokens grant limited board access.", mondayHint: "monday.com guest / share.", lessonId: "join.share", pathHint: "/join/" },
];

const SPOT_BY_ID = new Map(SPOTS.map((spot) => [spot.id, spot]));

export function getSpot(id: string): LearnSpotDef | undefined {
  return SPOT_BY_ID.get(id);
}

export function spotsForLesson(lessonId: string): LearnSpotDef[] {
  return SPOTS.filter((spot) => spot.lessonId === lessonId);
}

export function spotsForPath(pathname: string): LearnSpotDef[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  const matched = SPOTS.filter((spot) => spot.pathHint && path.includes(spot.pathHint));
  if (matched.length > 0) return matched;
  return SPOTS.filter((spot) => spot.global);
}

export function searchSpotText(query: string): LearnSpotDef[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return SPOTS.filter((spot) =>
    [spot.id, spot.title, spot.body, spot.mondayHint ?? ""].join(" ").toLowerCase().includes(q)
  );
}
