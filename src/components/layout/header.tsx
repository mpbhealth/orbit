"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight, LayoutGrid, Calendar, Kanban, Menu, GanttChart, PieChart, Users, ClipboardList } from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { cn } from "@/lib/utils/cn";
import { useMobile } from "@/providers/mobile-provider";
import { FeatureTip } from "@/components/learn/FeatureTip";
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
}

export function Header({ title, breadcrumbs, boardId, workspaceId }: HeaderProps) {
  const pathname = usePathname();
  const { isMobile, isTablet, toggleSidebar } = useMobile();

  const boardBase =
    boardId && workspaceId ? `/workspaces/${workspaceId}/boards/${boardId}` : "";
  const isTableView =
    Boolean(boardBase) &&
    (pathname === boardBase || pathname === `${boardBase}/`);

  const viewLinks = boardBase
    ? [
        { href: boardBase, label: "Table", icon: LayoutGrid, active: isTableView },
        {
          href: `${boardBase}/kanban`,
          label: "Kanban",
          icon: Kanban,
          active: pathname.includes("/kanban"),
        },
        {
          href: `${boardBase}/calendar`,
          label: "Calendar",
          icon: Calendar,
          active: pathname.includes("/calendar"),
        },
        {
          href: `${boardBase}/timeline`,
          label: "Timeline",
          icon: GanttChart,
          active: pathname.includes("/timeline"),
        },
        {
          href: `${boardBase}/chart`,
          label: "Chart",
          icon: PieChart,
          active: pathname.includes("/chart"),
        },
        {
          href: `${boardBase}/workload`,
          label: "Workload",
          icon: Users,
          active: pathname.includes("/workload"),
        },
        {
          href: `${boardBase}/forms`,
          label: "Form",
          icon: ClipboardList,
          active: pathname.includes("/forms"),
        },
      ]
    : [];

  // Truncate breadcrumbs on mobile - show only last 2
  const displayBreadcrumbs = breadcrumbs && isMobile 
    ? breadcrumbs.slice(-2) 
    : breadcrumbs;

  return (
    <header className={cn(
      "flex h-14 items-center justify-between border-b bg-card",
      "px-3 sm:px-4 lg:px-6",
      "safe-area-top"
    )}>
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {/* Hamburger menu for mobile */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className="h-10 w-10 flex-shrink-0 lg:hidden"
          aria-label="Toggle menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <PageBackButton />

        {/* Mobile logo (shown when no breadcrumbs) */}
        {isMobile && !breadcrumbs && !title && (
          <Link href={APP.home} className="lg:hidden" aria-label="ARYX Orbit home">
            <AryxLogo size="sm" />
          </Link>
        )}

        {/* Breadcrumbs */}
        {displayBreadcrumbs && displayBreadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 text-sm min-w-0 overflow-hidden">
            {/* Show ellipsis on mobile if we truncated */}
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

        {/* Title (if no breadcrumbs) */}
        {!breadcrumbs && title && (
          <h1 className="text-lg font-semibold truncate">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-4 flex-shrink-0">
        {/* View switcher for board pages */}
        {viewLinks.length > 0 && (
          <>
            <LearnSpot id="boards.views">
            <FeatureTip tipId="boards.views">
            <div
              data-tour="board-views"
              className={cn(
              "flex items-center overflow-x-auto max-w-[52vw] sm:max-w-none"
            )}>
              {viewLinks.map((link) => (
                <Link key={link.href} href={link.href}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "h-8",
                      "px-2 sm:px-3",
                      "gap-1 sm:gap-2",
                      link.active && "text-foreground font-medium"
                    )}
                  >
                    <link.icon className="h-4 w-4" />
                    {/* Hide label on small screens */}
                    <span className="hidden sm:inline">{link.label}</span>
                  </Button>
                </Link>
              ))}
            </div>
            </FeatureTip>
            </LearnSpot>
            <Separator orientation="vertical" className="h-6 hidden sm:block" />
          </>
        )}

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

// Mobile-specific header for pages that need it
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
