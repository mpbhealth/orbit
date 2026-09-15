"use client";

import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMobile } from "@/providers/mobile-provider";
import { useCurrentWorkspace } from "@/providers/workspace-provider";

export function MobileAppBar() {
  const { toggleSidebar } = useMobile();
  const { workspace } = useCurrentWorkspace();

  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b bg-card px-2 safe-area-top lg:hidden">
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleSidebar}
        className="h-10 w-10 shrink-0"
        aria-label="Open workspace menu"
        aria-controls="mobile-sidebar"
      >
        <Menu className="h-5 w-5" />
      </Button>
      <p className="truncate text-sm font-medium">{workspace?.name ?? "Orbit"}</p>
    </div>
  );
}
