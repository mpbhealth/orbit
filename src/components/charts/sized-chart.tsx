"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

interface SizedChartProps {
  height: number;
  children: ReactElement;
}

/**
 * Mount Recharts only after the wrapper has a real box.
 * ResponsiveContainer otherwise measures width/height as -1 and logs.
 */
export function SizedChart({ height, children }: SizedChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const { width, height: boxHeight } = el.getBoundingClientRect();
      setReady(width > 0 && boxHeight > 0);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="w-full min-w-0" style={{ height }}>
      {ready ? (
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          {children}
        </ResponsiveContainer>
      ) : null}
    </div>
  );
}
