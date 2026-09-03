"use client";

import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { useWorkspace } from "@/providers/workspace-provider";

export function TrainingModeBanner() {
  const { currentWorkspace } = useWorkspace();
  if (!currentWorkspace?.training_mode) return null;

  return (
    <div
      data-testid="training-mode-banner"
      className="flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-950 dark:text-amber-100"
    >
      <GraduationCap className="h-3.5 w-3.5 shrink-0" />
      <span>
        Practice workspace. Tours stay optional — replay them anytime from Help.
      </span>
      <Link
        href={`/workspaces/${currentWorkspace.id}/settings`}
        className="underline underline-offset-2 hover:text-foreground"
      >
        Settings
      </Link>
    </div>
  );
}
