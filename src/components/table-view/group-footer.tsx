"use client";

import { useState } from "react";
import { numberSummariesForItems, statusMixForItems } from "@/lib/views/group-by";
import { CHECKBOX_COLUMN_WIDTH } from "@/lib/views/column-widths";
import { groupRailStyle } from "@/lib/views/board-density";
import { cn } from "@/lib/utils/cn";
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
  itemWidth,
  columnWidths,
  pinOffsets,
  canEdit,
  groupColor,
}: {
  items: ItemWithCells[];
  columns: BoardColumn[];
  itemWidth: number;
  columnWidths: Record<string, number>;
  pinOffsets?: Record<string, number>;
  canEdit?: boolean;
  groupColor?: string | null;
}) {
  const [numberMode, setNumberMode] = useState<NumberMode>("sum");
  const mix = statusMixForItems(items, columns);
  const totals = mix.reduce((sum, entry) => sum + entry.count, 0);
  const numbers = numberSummariesForItems(items, columns);
  const numbersByColumn = new Map(numbers.map((entry) => [entry.columnId, entry]));
  const done =
    mix.find((entry) => /done|complete/i.test(entry.label))?.count ?? 0;

  return (
    <div
      className="flex items-stretch border-b text-xs text-muted-foreground"
      style={{
        minHeight: 28,
        minWidth: CHECKBOX_COLUMN_WIDTH + itemWidth,
        ...groupRailStyle(groupColor),
      }}
    >
      <div className="w-12 shrink-0 sticky left-0 bg-card" />
      <div
        className="sticky left-12 z-10 flex shrink-0 items-center border-r bg-card px-4"
        style={{ width: itemWidth }}
      >
        {totals > 0 ? `${done}/${totals}` : items.length}
      </div>
      {columns.map((column) => {
        const number = numbersByColumn.get(column.id);
        const showStatus = column.type === "status" && mix.length > 0 && totals > 0;
        const value = number
          ? numberMode === "sum"
            ? number.sum
            : numberMode === "avg"
              ? items.length
                ? number.sum / items.length
                : 0
              : items.length
          : null;
        const formatted =
          value == null
            ? null
            : numberMode === "avg"
              ? value.toFixed(1)
              : value.toLocaleString();

        return (
          <div
            key={column.id}
            className={cn(
              "flex shrink-0 items-center justify-center border-r px-2",
              pinOffsets?.[column.id] != null && "sticky z-10 bg-card"
            )}
            style={{
              width: columnWidths[column.id],
              ...(pinOffsets?.[column.id] != null ? { left: pinOffsets[column.id] } : {}),
            }}
          >
            {showStatus && (
              <div className="flex h-1.5 w-full max-w-[7rem] overflow-hidden rounded-full bg-muted">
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
            {number && formatted != null && (
              <button
                type="button"
                className="hover:text-foreground"
                onClick={() => setNumberMode(NEXT_MODE[numberMode])}
                title="Cycle sum, average, and count"
              >
                {numberMode} {formatted}
              </button>
            )}
          </div>
        );
      })}
      {canEdit && <div className="w-12 shrink-0 border-l" />}
    </div>
  );
}
