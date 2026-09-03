export const HELP_EVENT_NAMES = [
  "lesson_complete",
  "tour_complete",
  "tour_skip",
] as const;

export type HelpEventName = (typeof HELP_EVENT_NAMES)[number];

const SUBJECT_RE = /^[a-z0-9][a-z0-9._-]{0,79}$/;

export function isHelpEventName(value: string): value is HelpEventName {
  return (HELP_EVENT_NAMES as readonly string[]).includes(value);
}

export function isHelpSubjectId(value: string): boolean {
  return SUBJECT_RE.test(value);
}

export interface HelpAnalyticsRow {
  day: string;
  event_name: HelpEventName;
  subject_id: string;
  count: number;
}

export interface HelpAnalyticsSummary {
  days: number;
  totals: Record<HelpEventName, number>;
  rows: HelpAnalyticsRow[];
}

export function summarizeHelpEvents(
  rows: HelpAnalyticsRow[],
  days = 14
): HelpAnalyticsSummary {
  const totals: Record<HelpEventName, number> = {
    lesson_complete: 0,
    tour_complete: 0,
    tour_skip: 0,
  };
  for (const row of rows) {
    totals[row.event_name] += row.count;
  }
  return { days, totals, rows };
}
