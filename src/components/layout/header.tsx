"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { ChevronRight, LayoutGrid, Calendar, Kanban } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { cn } from "@/lib/utils/cn";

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

  // Determine current view for board pages
  const isTableView = pathname.endsWith(boardId || "") || pathname.endsWith("/");
  const isKanbanView = pathname.includes("/kanban");
  const isCalendarView = pathname.includes("/calendar");

  const viewLinks = boardId && workspaceId ? [
    {
      href: `/workspaces/${workspaceId}/boards/${boardId}`,
      label: "Table",
      icon: LayoutGrid,
      active: isTableView,
    },
    {
      href: `/workspaces/${workspaceId}/boards/${boardId}/kanban`,
      label: "Kanban",
      icon: Kanban,
      active: isKanbanView,
    },
    {
      href: `/workspaces/${workspaceId}/boards/${boardId}/calendar`,
      label: "Calendar",
      icon: Calendar,
      active: isCalendarView,
    },
  ] : [];

  return (
    <header className="flex h-14 items-center justify-between border-b bg-card px-6">
      <div className="flex items-center gap-2">
        {/* Breadcrumbs */}
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav className="flex items-center gap-1 text-sm">
            {breadcrumbs.map((crumb, index) => (
              <div key={index} className="flex items-center gap-1">
                {index > 0 && (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
                {crumb.href ? (
                  <Link
                    href={crumb.href}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium">{crumb.label}</span>
                )}
              </div>
            ))}
          </nav>
        )}

        {/* Title (if no breadcrumbs) */}
        {!breadcrumbs && title && (
          <h1 className="text-lg font-semibold">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* View switcher for board pages */}
        {viewLinks.length > 0 && (
          <>
            <div className="flex items-center rounded-lg border bg-muted/50 p-1">
              {viewLinks.map((link) => (
                <Link key={link.href} href={link.href}>
                  <Button
                    variant={link.active ? "secondary" : "ghost"}
                    size="sm"
                    className={cn(
                      "gap-2",
                      link.active && "bg-background shadow-sm"
                    )}
                  >
                    <link.icon className="h-4 w-4" />
                    {link.label}
                  </Button>
                </Link>
              ))}
            </div>
            <Separator orientation="vertical" className="h-6" />
          </>
        )}

        {/* Notifications */}
        <NotificationBell />
      </div>
    </header>
  );
}

