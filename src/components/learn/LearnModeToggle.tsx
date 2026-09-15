"use client";

import { GraduationCap } from "lucide-react";
import { useHelpOptional } from "@/providers/help-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

export function LearnModeToggle({ className }: { className?: string }) {
  const help = useHelpOptional();
  if (!help) return null;

  return (
    <Button
      type="button"
      variant={help.learnMode ? "secondary" : "ghost"}
      size="sm"
      className={cn("h-9 gap-1.5 px-2 sm:px-3", className)}
      aria-pressed={help.learnMode}
      aria-label={help.learnMode ? "Turn off Learn mode" : "Turn on Learn mode"}
      data-testid="learn-mode-toggle"
      onClick={() => void help.setLearnMode(!help.learnMode)}
    >
      <GraduationCap className="h-4 w-4" />
      <span className="hidden sm:inline">Learn</span>
    </Button>
  );
}
