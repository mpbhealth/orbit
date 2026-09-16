"use client";

import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { useMobile } from "@/providers/mobile-provider";
import { useCurrentWorkspace } from "@/providers/workspace-provider";

export function MobileAppBar() {
  const { toggleSidebar } = useMobile();
  const { workspace } = useCurrentWorkspace();

  return (
    <div
      data-testid="mobile-app-bar"
      className="mobile-app-bar flex h-12 shrink-0 items-center gap-1 border-b bg-card px-1.5 safe-area-top lg:hidden"
    >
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
      <p className="min-w-0 flex-1 truncate text-sm font-medium">
        {workspace?.name ?? "Orbit"}
      </p>
      <LearnSpot id="header.help-beacon">
        <HelpBeacon />
      </LearnSpot>
      <LearnSpot id="header.notifications">
        <NotificationBell />
      </LearnSpot>
    </div>
  );
}
