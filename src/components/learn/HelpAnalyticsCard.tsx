import { BarChart3 } from "lucide-react";
import type { HelpAnalyticsSummary } from "@/lib/learn/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const LABELS = {
  lesson_complete: "Lessons completed",
  tour_complete: "Tours finished",
  tour_skip: "Tours skipped",
} as const;

export function HelpAnalyticsCard({ analytics }: { analytics: HelpAnalyticsSummary }) {
  const empty =
    analytics.totals.lesson_complete +
      analytics.totals.tour_complete +
      analytics.totals.tour_skip ===
    0;

  return (
    <Card data-testid="help-analytics">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5" />
          Learning activity
        </CardTitle>
        <CardDescription>
          Last {analytics.days} days. Workspace totals only — no people, emails, or IDs.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {(Object.keys(LABELS) as Array<keyof typeof LABELS>).map((key) => (
            <div key={key} className="rounded-xl border border-border px-3 py-2">
              <p className="text-2xl font-semibold tabular-nums">{analytics.totals[key]}</p>
              <p className="text-xs text-muted-foreground">{LABELS[key]}</p>
            </div>
          ))}
        </div>
        {empty ? (
          <p className="text-sm text-muted-foreground">
            Counts appear when someone completes a lesson or finishes or skips a tour.
          </p>
        ) : (
          <ul className="max-h-48 space-y-1 overflow-auto text-sm">
            {analytics.rows.slice(0, 12).map((row) => (
              <li
                key={`${row.day}-${row.event_name}-${row.subject_id}`}
                className="flex justify-between gap-3 text-muted-foreground"
              >
                <span className="truncate">
                  {row.day} · {LABELS[row.event_name]} · {row.subject_id}
                </span>
                <span className="tabular-nums text-foreground">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
