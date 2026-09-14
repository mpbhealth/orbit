"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getStationQueues, type StationQueueKind, type StationQueueRow } from "@/lib/actions/station";
import { uniqueQueueRows } from "@/lib/station/queues";
import { updateItem } from "@/lib/actions/items";
import { useUser } from "@/providers/supabase-provider";
import { toast } from "@/lib/hooks/use-toast";

interface QueueWidgetProps {
  workspaceId: string;
  config?: Record<string, unknown>;
}

const FILTERS: Array<{ id: "all" | StationQueueKind; label: string }> = [
  { id: "all", label: "All" },
  { id: "unassigned", label: "Unassigned" },
  { id: "overdue", label: "Overdue" },
  { id: "pending", label: "Pending" },
  { id: "signal", label: "Signals" },
];

export function QueueWidget({ workspaceId }: QueueWidgetProps) {
  const router = useRouter();
  const { user } = useUser();
  const [queues, setQueues] = useState<Awaited<ReturnType<typeof getStationQueues>> | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    setIsLoading(true);
    const data = await getStationQueues(workspaceId);
    setQueues(data);
    setIsLoading(false);
  };

  useEffect(() => {
    void load();
  }, [workspaceId]);

  const rows = useMemo(() => {
    if (!queues) return [];
    if (filter === "all") {
      return uniqueQueueRows([
        ...queues.overdue,
        ...queues.unassigned,
        ...queues.pending,
        ...queues.signals,
      ]);
    }
    if (filter === "unassigned") return queues.unassigned;
    if (filter === "overdue") return queues.overdue;
    if (filter === "pending") return queues.pending;
    return queues.signals;
  }, [filter, queues]);

  const counts = queues?.counts ?? {
    all: 0,
    unassigned: 0,
    overdue: 0,
    pending: 0,
    signal: 0,
  };

  const emptyCopy =
    filter === "signal"
      ? { title: "No live integration signals", detail: "Orbit Connect signals show up here." }
      : filter === "overdue"
        ? { title: "No overdue work", detail: "Nothing past due on open items." }
        : filter === "pending"
          ? { title: "No pending work", detail: "No open items waiting or in progress." }
          : { title: "No unassigned work", detail: "Queue rows come from open board items." };

  const totalForFilter = filter === "all" ? counts.all : counts[filter];
  const hiddenCount = Math.max(totalForFilter - rows.length, 0);

  const handleClaim = async (row: StationQueueRow) => {
    if (!row.itemId || !user) return;
    setClaimingId(row.id);
    const result = await updateItem(row.itemId, { assignee_id: user.id });
    setClaimingId(null);
    if (!result.success) {
      toast({ title: "Could not claim item", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Claimed" });
    await load();
  };

  if (isLoading) {
    return (
      <div className="orbit-panel flex min-h-[200px] items-center justify-center p-6">
        <Loader2 className="h-5 w-5 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="orbit-panel">
      <div className="flex flex-wrap items-center gap-1 border-b border-border p-2">
        {FILTERS.map((entry) => (
          <button
            key={entry.id}
            onClick={() => setFilter(entry.id)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold",
              filter === entry.id ? "bg-background text-foreground shadow-sm" : "text-foreground/70 hover:bg-muted"
            )}
          >
            {entry.label}
            <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px]">
              {entry.id === "all" ? counts.all : counts[entry.id]}
            </span>
          </button>
        ))}
      </div>
      <ScrollArea className="h-[250px]">
        <div className="space-y-1 p-2">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Inbox className="mb-2 h-5 w-5 text-violet-500" />
              <p className="text-sm font-medium">{emptyCopy.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{emptyCopy.detail}</p>
            </div>
          ) : (
            rows.map((row) => (
              <div
                key={row.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-muted p-3"
              >
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => router.push(row.href)}
                >
                  <p className="truncate text-sm font-medium">{row.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{row.subtitle}</p>
                </button>
                {row.claimable && row.itemId && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={claimingId === row.id}
                    onClick={() => void handleClaim(row)}
                  >
                    {claimingId === row.id ? "Claiming…" : "Claim"}
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      </ScrollArea>
      {hiddenCount > 0 && (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Showing {rows.length} of {totalForFilter}. Open a board to work the rest.
        </p>
      )}
    </div>
  );
}
