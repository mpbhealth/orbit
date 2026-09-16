"use client";

import Link from "next/link";
import { ChevronRight, Menu } from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { cn } from "@/lib/utils/cn";
import { useMobile } from "@/providers/mobile-provider";
import { HelpBeacon } from "@/components/learn/HelpBeacon";
import { LearnModeToggle } from "@/components/learn/LearnModeToggle";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { APP } from "@/lib/nav";
import { PageBackButton } from "@/components/layout/page-back-button";

interface HeaderProps {
  title?: string;
  breadcrumbs?: Array<{
    label: string;
    href?: string;
  }>;
  boardId?: string;
  workspaceId?: string;
  className?: string;
}

export function Header({ title, breadcrumbs, className }: HeaderProps) {
  const { isMobile } = useMobile();

  const displayBreadcrumbs = breadcrumbs && isMobile
    ? breadcrumbs.slice(-2)
    : breadcrumbs;

  return (
    <header className={cn(
      "flex h-11 items-center justify-between border-b bg-card lg:h-14",
      "px-3 sm:px-4 lg:px-6",
      className
    )}>
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <PageBackButton />

        {isMobile && !breadcrumbs && !title && (
          <Link href={APP.home} className="lg:hidden" aria-label="ARYX Orbit home">
            <AryxLogo size="sm" />
          </Link>
        )}

        {displayBreadcrumbs && displayBreadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 text-sm min-w-0 overflow-hidden">
            {isMobile && breadcrumbs && breadcrumbs.length > 2 && (
              <>
                <span className="text-muted-foreground">...</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              </>
            )}
            {displayBreadcrumbs.map((crumb, index) => (
              <div key={index} className="flex items-center gap-1 min-w-0">
                {index > 0 && (
                  <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className={cn(
                      "text-muted-foreground hover:text-foreground transition-colors",
                      "truncate max-w-[100px] sm:max-w-[150px] lg:max-w-none"
                    )}
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium truncate max-w-[120px] sm:max-w-[200px] lg:max-w-none">
                    {crumb.label}
                  </span>
                )}
              </div>
            ))}
          </nav>
        )}

        {!breadcrumbs && title && (
          <h1 className="text-lg font-semibold truncate">{title}</h1>
        )}
      </div>

      <div className="hidden items-center gap-2 sm:gap-4 lg:flex flex-shrink-0">
        <LearnSpot id="header.learn-mode">
          <LearnModeToggle />
        </LearnSpot>
        <LearnSpot id="header.help-beacon">
          <HelpBeacon />
        </LearnSpot>

        <LearnSpot id="header.notifications">
          <NotificationBell />
        </LearnSpot>
      </div>
    </header>
  );
}

export function MobileHeader({
  title,
  showBack = false,
  onBack
}: {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
}) {
  const { toggleSidebar } = useMobile();

  return (
    <header className={cn(
      "flex h-14 items-center gap-3 border-b bg-card px-3",
      "safe-area-top lg:hidden"
    )}>
      <Button
        variant="ghost"
        size="icon"
        onClick={showBack ? onBack : toggleSidebar}
        className="h-10 w-10"
        aria-label={showBack ? "Go back" : "Toggle menu"}
      >
        <Menu className="h-5 w-5" />
      </Button>
      <h1 className="text-lg font-semibold truncate">{title}</h1>
    </header>
  );
}
