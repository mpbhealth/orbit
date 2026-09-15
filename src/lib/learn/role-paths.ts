const MIGRATE_PREFIX = ["migrate.monday", "migrate.import"] as const;

export const ROLE_LEARNING_PATHS: Record<string, { label: string; lessonIds: string[] }> = {
  concierge: {
    label: "Concierge",
    lessonIds: [
      ...MIGRATE_PREFIX,
      "start.welcome",
      "station.overview",
      "os.dock",
      "mywork.inbox",
      "announce.read",
      "messages.channels",
    ],
  },
  sales: {
    label: "Sales",
    lessonIds: [
      ...MIGRATE_PREFIX,
      "start.welcome",
      "station.overview",
      "boards.table",
      "boards.item",
      "quicklinks.galaxy",
      "automations.builder",
    ],
  },
  accounting: {
    label: "Accounting",
    lessonIds: [
      ...MIGRATE_PREFIX,
      "start.welcome",
      "mywork.inbox",
      "boards.table",
      "boards.views",
      "dashboard.kpis",
      "automations.builder",
    ],
  },
  it: {
    label: "IT",
    lessonIds: [
      ...MIGRATE_PREFIX,
      "start.welcome",
      "os.dock",
      "boards.table",
      "admin.tools",
      "admin.integrations",
      "admin.webhooks",
    ],
  },
  leadership: {
    label: "Leadership",
    lessonIds: [
      ...MIGRATE_PREFIX,
      "start.welcome",
      "station.overview",
      "dashboard.kpis",
      "announce.write",
      "admin.settings",
      "templates.gallery",
    ],
  },
  custom: {
    label: "Custom",
    lessonIds: [
      ...MIGRATE_PREFIX,
      "start.welcome",
      "station.overview",
      "os.dock",
      "boards.table",
      "mywork.inbox",
    ],
  },
};
