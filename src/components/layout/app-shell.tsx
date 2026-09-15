"use client";

import { ReactNode } from "react";
import { LearnModeBanner } from "@/components/learn/LearnModeBanner";
import { TrainingModeBanner } from "@/components/learn/TrainingModeBanner";
import { MobileAppBar } from "@/components/layout/mobile-app-bar";
import { WorkspaceRail } from "@/components/layout/workspace-rail";
import { cn } from "@/lib/utils/cn";

interface AppShellProps {
  children: ReactNode;
}

/**
 * AppShell - Responsive layout wrapper for the app
 * Handles the overall layout structure with mobile-first approach
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div
      className={cn(
        "flex h-screen flex-col overflow-hidden bg-background",
        // Safe area insets for notch devices
        "safe-area-inset"
      )}
    >
      <TrainingModeBanner />
      <LearnModeBanner />
      <MobileAppBar />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceRail />
        {children}
      </div>
    </div>
  );
}




