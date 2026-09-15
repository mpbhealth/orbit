"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getTip } from "@/lib/learn/tips";
import { useHelpOptional } from "@/providers/help-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export function FeatureTip({
  tipId,
  children,
  className,
  placement = "bottom",
}: {
  tipId: string;
  children: React.ReactNode;
  className?: string;
  placement?: "bottom" | "top";
}) {
  const help = useHelpOptional();
  const tip = getTip(tipId);
  const [mounted, setMounted] = useState(false);
  const registerTip = help?.registerTip;
  const unregisterTip = help?.unregisterTip;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!registerTip || !tip) return;
    registerTip(tipId);
    return () => unregisterTip?.(tipId);
  }, [registerTip, unregisterTip, tip, tipId]);

  const visible = Boolean(
    mounted && help && tip && help.isTipActive(tipId)
  );

  return (
    <div className={cn("relative pointer-events-none", className)}>
      <div className="pointer-events-auto">{children}</div>
      {visible ? (
        <div
          role="dialog"
          aria-label={tip?.title}
          className={cn(
            // The card floats over page content, so only its own controls may take
            // clicks — otherwise it silently swallows presses on whatever sits behind.
            "pointer-events-none absolute z-[80] w-64 rounded-xl border border-border bg-card p-3 shadow-lg",
            "after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:ring-2 after:ring-primary/40 after:animate-pulse",
            placement === "top" ? "bottom-full left-0 mb-2" : "left-0 top-full mt-2"
          )}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          <p className="text-sm font-semibold text-foreground">{tip?.title}</p>
          <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{tip?.body}</p>
          <div className="pointer-events-auto relative z-10 mt-3 flex items-center justify-between gap-2">
            {tip?.learnHref ? (
              <Link href={tip.learnHref} className="text-xs font-medium text-primary hover:underline">
                Learn more
              </Link>
            ) : (
              <span />
            )}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 text-xs"
              onClick={() => {
                void help?.dismissTip(tipId);
              }}
            >
              Got it
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
