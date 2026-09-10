"use client";

import { useRef } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils/cn";

export function ColumnResizeHandle({
  width,
  onResize,
  onResizeEnd,
}: {
  width: number;
  onResize: (next: number) => void;
  onResizeEnd: (next: number) => void;
}) {
  const startX = useRef(0);
  const startWidth = useRef(width);
  const current = useRef(width);
  const dragging = useRef(false);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-valuenow={width}
          aria-label="Resize column"
          className={cn(
            "absolute right-0 top-0 z-20 h-full w-1.5 cursor-col-resize",
            "hover:bg-primary/40 active:bg-primary/60"
          )}
          draggable={false}
          onMouseDown={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            dragging.current = true;
            startX.current = event.clientX;
            startWidth.current = width;
            current.current = width;
            (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!dragging.current) return;
            const next = startWidth.current + (event.clientX - startX.current);
            current.current = next;
            onResize(next);
          }}
          onPointerUp={() => {
            if (!dragging.current) return;
            dragging.current = false;
            onResizeEnd(current.current);
          }}
        />
      </TooltipTrigger>
      <TooltipContent side="top">Resize column</TooltipContent>
    </Tooltip>
  );
}
