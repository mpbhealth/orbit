"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getTour } from "@/lib/learn/tours";
import { useHelpOptional } from "@/providers/help-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function measure(target: string): Rect | null {
  const el = document.querySelector(`[data-tour="${target}"]`);
  if (!el) return null;
  const box = el.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return null;
  return { top: box.top, left: box.left, width: box.width, height: box.height };
}

export function PageTour() {
  const help = useHelpOptional();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTour = searchParams.get("tour");
  const requested = help?.startTourId || queryTour;
  const tour = requested ? getTour(requested) : undefined;

  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const current = tour?.steps[step];

  const refreshRect = useCallback(() => {
    if (!current) {
      setRect(null);
      return;
    }
    setRect(measure(current.target));
  }, [current]);

  useEffect(() => {
    setStep(0);
    if (requested && document.activeElement instanceof HTMLElement) {
      setReturnFocus(document.activeElement);
    }
  }, [requested]);

  useEffect(() => {
    refreshRect();
    window.addEventListener("resize", refreshRect);
    window.addEventListener("scroll", refreshRect, true);
    return () => {
      window.removeEventListener("resize", refreshRect);
      window.removeEventListener("scroll", refreshRect, true);
    };
  }, [refreshRect, pathname]);

  const close = useCallback(
    async (completed: boolean) => {
      if (tour && help) {
        await help.completeTour(tour.id, { skipped: !completed });
      } else {
        help?.clearStartTour();
      }
      if (queryTour) {
        const params = new URLSearchParams(searchParams.toString());
        params.delete("tour");
        const qs = params.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }
      window.requestAnimationFrame(() => returnFocus?.focus());
    },
    [help, pathname, queryTour, returnFocus, router, searchParams, tour]
  );

  useEffect(() => {
    if (!tour) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        void close(false);
      }
      if (event.key === "ArrowRight" || event.key === "Enter") {
        event.preventDefault();
        if (step >= tour.steps.length - 1) {
          void close(true);
        } else {
          setStep((value) => value + 1);
        }
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setStep((value) => Math.max(0, value - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, step, tour]);

  const popoverStyle = useMemo(() => {
    if (!rect) {
      return { top: "30%", left: "50%", transform: "translate(-50%, 0)" } as const;
    }
    const below = rect.top + rect.height + 12;
    const top = below + 180 > window.innerHeight ? Math.max(16, rect.top - 168) : below;
    const left = Math.min(Math.max(16, rect.left), window.innerWidth - 336);
    return { top, left };
  }, [rect]);

  if (!mounted || !help || !tour || !current) return null;

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={current.title}>
      <div className="absolute inset-0 bg-background/70" onClick={() => void close(false)} />
      {rect && (
        <div
          className="pointer-events-none absolute rounded-xl ring-2 ring-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
          }}
        />
      )}
      <div
        className={cn(
          "absolute w-80 rounded-2xl border border-border bg-card p-4 shadow-xl"
        )}
        style={popoverStyle}
      >
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">
          Step {step + 1} of {tour.steps.length}
        </p>
        <h3 className="text-sm font-semibold text-foreground">{current.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{current.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={() => void close(false)}>
            Skip
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={step === 0}
              onClick={() => setStep((value) => Math.max(0, value - 1))}
            >
              Back
            </Button>
            <Button
              size="sm"
              onClick={() => {
                if (step >= tour.steps.length - 1) {
                  void close(true);
                } else {
                  setStep((value) => value + 1);
                }
              }}
            >
              {step >= tour.steps.length - 1 ? "Done" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
