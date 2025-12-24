"use client";

import { ReactNode } from "react";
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
        "flex h-screen overflow-hidden bg-background",
        // Safe area insets for notch devices
        "safe-area-inset"
      )}
    >
      {children}
    </div>
  );
}




