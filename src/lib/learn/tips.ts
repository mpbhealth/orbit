import type { FeatureTipDef } from "./types";

export const TIPS: FeatureTipDef[] = [
  {
    id: "station.mission-modes",
    title: "Mission modes",
    body: "Switch Command, Focus, Triage, Leadership, or Deep Work to change what Station emphasizes.",
    learnHref: "/learn/station.overview",
  },
  {
    id: "os.dock-search",
    title: "Search and commands",
    body: "⌘K opens the palette. Press / for slash commands.",
    learnHref: "/learn/os.dock",
  },
  {
    id: "boards.views",
    title: "Board views",
    body: "Table is the default. Kanban, calendar, and timeline use the same items.",
    learnHref: "/learn/boards.table",
  },
  {
    id: "boards.mentions",
    title: "@mentions",
    body: "Type @name in a comment to notify someone. It shows up in Notifications and My Work.",
    learnHref: "/learn/boards.item",
  },
  {
    id: "mywork.overdue",
    title: "Overdue tab",
    body: "Late work across every board you belong to. Start here when the list is long.",
    learnHref: "/learn/mywork.inbox",
  },
];

export function getTip(id: string): FeatureTipDef | undefined {
  return TIPS.find((tip) => tip.id === id);
}

export function firstMountedTip(mountedIds: string[], dismissed: string[]): string | null {
  return (
    TIPS.map((tip) => tip.id).find(
      (id) => mountedIds.includes(id) && !dismissed.includes(id)
    ) ?? null
  );
}

/** First-run coachmarks hide while Learn Mode is explaining the live UI. */
export function isCoachmarkVisible(learnMode: boolean, isActive: boolean): boolean {
  return !learnMode && isActive;
}
