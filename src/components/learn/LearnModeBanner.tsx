"use client";

import { useEffect } from "react";
import { GraduationCap } from "lucide-react";
import { useHelpOptional } from "@/providers/help-provider";
import { Button } from "@/components/ui/button";

export function LearnModeBanner() {
  const help = useHelpOptional();

  useEffect(() => {
    if (!help?.learnMode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const target = event.target as HTMLElement | null;
        if (target?.closest('[role="dialog"]')) return;
        event.preventDefault();
        void help.setLearnMode(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [help]);

  if (!help?.learnMode) return null;

  return (
    <div
      data-testid="learn-mode-banner"
      className="flex items-center justify-center gap-2 border-b border-primary/25 bg-primary/10 px-4 py-1.5 text-xs text-foreground"
    >
      <GraduationCap className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Learn mode on — hover a highlighted control. Esc turns it off.</span>
      <span className="sm:hidden">Learn mode on</span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-xs"
        onClick={() => void help.setLearnMode(false)}
      >
        Turn off
      </Button>
    </div>
  );
}
