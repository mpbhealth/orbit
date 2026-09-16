"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Home,
  LayoutGrid,
  MoreHorizontal,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { APP, workspacePath } from "@/lib/nav";
import {
  isWorkspaceMorePath,
  requestSidebarFavorites,
  requestSidebarMore,
} from "@/lib/nav/sidebar-events";
import { useCurrentWorkspace } from "@/providers/workspace-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { LearnSpot } from "@/components/learn/LearnSpot";

type RailKey = "home" | "favorites" | "boards" | "notifications" | "more";

export function WorkspaceRail() {
  const pathname = usePathname();
  const { workspace } = useCurrentWorkspace();
  const workspaceId = workspace?.id;
  const isGuest = Boolean(workspace?.isGuest);

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className="workspace-rail h-full w-14 shrink-0 flex-col items-center border-r bg-card py-3"
        aria-label="Workspace"
      >
        <nav className="flex flex-1 flex-col items-center gap-1">
          <LearnSpot id="nav.station">
            <RailLink
              href={APP.home}
              label="Home"
              icon={Home}
              tourId="nav-station"
              active={pathname === APP.home || pathname.includes("/station")}
            />
          </LearnSpot>
          <RailButton
            label="Favorites"
            icon={Star}
            active={false}
            onClick={requestSidebarFavorites}
          />
          <RailLink
            href={workspaceId ? workspacePath(workspaceId, "boards") : APP.home}
            label="Boards"
            icon={LayoutGrid}
            active={Boolean(workspaceId && pathname.includes(`/workspaces/${workspaceId}/boards`))}
          />
          <LearnSpot id="nav.notifications">
            <RailLink
              href={APP.notifications}
              label="Notifications"
              icon={Bell}
              active={pathname.startsWith(APP.notifications)}
            />
          </LearnSpot>
          {!isGuest && (
            <RailButton
              label="More"
              icon={MoreHorizontal}
              active={isWorkspaceMorePath(pathname)}
              onClick={requestSidebarMore}
            />
          )}
        </nav>
      </aside>
    </TooltipProvider>
  );
}

export function MobileRailSection({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { workspace } = useCurrentWorkspace();
  const workspaceId = workspace?.id;
  const isGuest = Boolean(workspace?.isGuest);

  const items: Array<{
    key: RailKey;
    label: string;
    href?: string;
    onClick?: () => void;
    icon: typeof Home;
    active: boolean;
  }> = [
    {
      key: "home",
      label: "Home",
      href: APP.home,
      icon: Home,
      active: pathname === APP.home || pathname.includes("/station"),
    },
    {
      key: "favorites",
      label: "Favorites",
      onClick: requestSidebarFavorites,
      icon: Star,
      active: false,
    },
    {
      key: "boards",
      label: "Boards",
      href: workspaceId ? workspacePath(workspaceId, "boards") : APP.home,
      icon: LayoutGrid,
      active: Boolean(workspaceId && pathname.includes(`/workspaces/${workspaceId}/boards`)),
    },
    {
      key: "notifications",
      label: "Notifications",
      href: APP.notifications,
      icon: Bell,
      active: pathname.startsWith(APP.notifications),
    },
  ];

  if (!isGuest) {
    items.push({
      key: "more",
      label: "More",
      onClick: requestSidebarMore,
      icon: MoreHorizontal,
      active: isWorkspaceMorePath(pathname),
    });
  }

  return (
    <nav className="space-y-1" aria-label="Workspace">
      {items.map((item) => {
        const Icon = item.icon;
        const className = cn(
          "relative flex min-h-11 w-full items-center gap-3 px-3 text-sm",
          item.active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
        );
        const body = (
          <>
            {item.active && (
              <span
                aria-hidden
                className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 bg-primary"
              />
            )}
            <Icon className={cn("h-4 w-4", item.active ? "text-primary" : "text-muted-foreground")} />
            <span>{item.label}</span>
          </>
        );
        if (item.href) {
          return (
            <Link key={item.key} href={item.href} onClick={onNavigate} className={className}>
              {body}
            </Link>
          );
        }
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              item.onClick?.();
              if (item.key !== "more" && item.key !== "favorites") onNavigate?.();
            }}
            className={className}
          >
            {body}
          </button>
        );
      })}
    </nav>
  );
}

function RailLink({
  href,
  label,
  icon: Icon,
  active,
  tourId,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  tourId?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={href}
          aria-label={label}
          data-tour={tourId}
          aria-current={active ? "page" : undefined}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center rounded-md",
            active ? "bg-primary/12 text-primary" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          )}
        >
          {active && (
            <span aria-hidden className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-primary" />
          )}
          <Icon className="h-5 w-5" />
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

function RailButton({
  label,
  icon: Icon,
  active,
  onClick,
}: {
  label: string;
  icon: typeof Home;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          className={cn(
            "relative flex h-10 w-10 items-center justify-center rounded-md",
            active ? "bg-primary/12 text-primary" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          )}
        >
          {active && (
            <span aria-hidden className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r bg-primary" />
          )}
          <Icon className="h-5 w-5" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}
