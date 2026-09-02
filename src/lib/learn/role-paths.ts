export const ROLE_LEARNING_PATHS: Record<string, { label: string; lessonIds: string[] }> = {
  concierge: {
    label: "Concierge",
    lessonIds: [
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
    lessonIds: ["start.welcome", "station.overview", "os.dock", "boards.table", "mywork.inbox"],
  },
};
