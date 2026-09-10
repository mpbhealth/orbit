"use client";

import { useState } from "react";
import { numberSummariesForItems, statusMixForItems } from "@/lib/views/group-by";
import type { ItemWithCells } from "@/types/app.types";
import type { BoardColumn } from "@/types/database.types";

type NumberMode = "sum" | "avg" | "count";

const NEXT_MODE: Record<NumberMode, NumberMode> = {
  sum: "avg",
  avg: "count",
  count: "sum",
};

export function GroupFooter({
  items,
  columns,
}: {
  items: ItemWithCells[];
  columns: BoardColumn[];
}) {
  const [numberMode, setNumberMode] = useState<NumberMode>("sum");
  const mix = statusMixForItems(items, columns);
  const totals = mix.reduce((sum, entry) => sum + entry.count, 0);
  const numbers = numberSummariesForItems(items, columns);
  const done =
    mix.find((entry) => /done|complete/i.test(entry.label))?.count ?? 0;

  return (
    <div className="flex items-center gap-3 px-14 py-1.5 border-b text-xs text-muted-foreground">
      {totals > 0 && mix.length > 0 && (
        <div className="flex h-1.5 w-40 overflow-hidden rounded-full bg-muted">
          {mix.map((entry) => (
            <div
              key={entry.id}
              className="h-full"
              style={{
                width: `${(entry.count / totals) * 100}%`,
                backgroundColor: entry.color,
              }}
            />
          ))}
        </div>
      )}
      <span>
        {done}/{totals || items.length}
      </span>
      {numbers.map((entry) => {
        const value =
          numberMode === "sum"
            ? entry.sum
            : numberMode === "avg"
              ? items.length
                ? entry.sum / items.length
                : 0
              : items.length;
        const formatted =
          numberMode === "avg" ? value.toFixed(1) : value.toLocaleString();
        return (
          <button
            key={entry.columnId}
            type="button"
            className="hover:text-foreground"
            onClick={() => setNumberMode(NEXT_MODE[numberMode])}
            title="Cycle sum, average, and count"
          >
            {entry.name} {numberMode} {formatted}
          </button>
        );
      })}
    </div>
  );
}
