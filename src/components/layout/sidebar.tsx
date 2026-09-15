"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Settings,
  LayoutDashboard,
  Zap,
  FileStack,
  Upload,
  Eye,
  User,
  MessageSquare,
  Mail,
  Calendar,
  Loader2,
  Rocket,
  Link as LinkIcon,
  Wrench,
  Plug,
  X,
  Megaphone,
  Trash2,
  BookOpen,
  FileText,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { WorkspaceSwitcher } from "./workspace-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { useCurrentWorkspace } from "@/providers/workspace-provider";
import { useMobile } from "@/providers/mobile-provider";
import { APP, workspacePath } from "@/lib/nav";
import { rememberBoardFromPath } from "@/lib/workspaces/last-board";
import { WorkspaceBoardTree } from "./workspace-board-tree";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  badge?: string;
  requiresWorkspace?: boolean;
  tourId?: string;
  learnSpotId?: string;
}

export function Sidebar() {
  const pathname = usePathname();
  const { workspace, isLoading } = useCurrentWorkspace();
  const { isMobile, isSidebarOpen, setSidebarOpen } = useMobile();

  const workspaceId = workspace?.id;
  const isGuest = Boolean(workspace?.isGuest);
  const ws = (page: string) => (workspaceId ? workspacePath(workspaceId, page) : "");
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    rememberBoardFromPath(pathname);
  }, [pathname]);

  const mainNavItems: NavItem[] = [
    ...(!isGuest
      ? [
          {
            href: ws("station"),
            label: "Station",
            icon: Rocket,
            requiresWorkspace: true,
            tourId: "nav-station",
            learnSpotId: "nav.station",
          } satisfies NavItem,
        ]
      : []),
    {
      href: APP.myWork,
      label: "My Work",
      icon: User,
      requiresWorkspace: false,
      tourId: "nav-my-work",
      learnSpotId: "nav.my-work",
    },
    {
      href: APP.notifications,
      label: "Notifications",
      icon: Bell,
      requiresWorkspace: false,
      learnSpotId: "nav.notifications",
    },
  ];

  const moreItems: NavItem[] = [
    {
      href: ws("docs"),
      label: "Docs",
      icon: FileText,
      requiresWorkspace: true,
      learnSpotId: "nav.docs",
    },
    {
      href: ws("recycle-bin"),
      label: "Recycle Bin",
      icon: Trash2,
      requiresWorkspace: true,
      learnSpotId: "nav.recycle",
    },
  ];

  const phase2Items: NavItem[] = [
    {
      href: ws("announcements"),
      label: "Announcements",
      icon: Megaphone,
      requiresWorkspace: true,
      learnSpotId: "nav.announcements",
    },
    {
      href: ws("messages"),
      label: "Messages",
      icon: MessageSquare,
      requiresWorkspace: true,
      learnSpotId: "nav.messages",
    },
    {
      href: ws("mail"),
      label: "Mail",
      icon: Mail,
      requiresWorkspace: true,
      learnSpotId: "nav.mail",
    },
    {
      href: ws("quicklinks"),
      label: "Quicklinks",
      icon: LinkIcon,
      requiresWorkspace: true,
      learnSpotId: "nav.quicklinks",
    },
    {
      href: ws("dashboard"),
      label: "Dashboard",
      icon: LayoutDashboard,
      requiresWorkspace: true,
      learnSpotId: "nav.dashboard",
    },
    {
      href: ws("saved-views"),
      label: "Saved Views",
      icon: Eye,
      requiresWorkspace: true,
      learnSpotId: "nav.saved-views",
    },
    {
      href: ws("automations"),
      label: "Automations",
      icon: Zap,
      requiresWorkspace: true,
      learnSpotId: "nav.automations",
    },
    {
      href: ws("calendar"),
      label: "Calendar",
      icon: Calendar,
      requiresWorkspace: true,
      learnSpotId: "nav.calendar",
    },
    {
      href: ws("templates"),
      label: "Templates",
      icon: FileStack,
      requiresWorkspace: true,
      learnSpotId: "nav.templates",
    },
    {
      href: ws("import"),
      label: "Import",
      icon: Upload,
      requiresWorkspace: true,
      learnSpotId: "nav.import",
    },
  ];

  const adminItems: NavItem[] = [
    {
      href: ws("admin/broadcasts"),
      label: "Broadcasts",
      icon: Megaphone,
      requiresWorkspace: true,
      learnSpotId: "nav.broadcasts",
    },
    {
      href: ws("admin/tools"),
      label: "Tools Registry",
      icon: Wrench,
      requiresWorkspace: true,
      learnSpotId: "nav.tools",
    },
    {
      href: ws("admin/integrations"),
      label: "Integrations",
      icon: Plug,
      requiresWorkspace: true,
      learnSpotId: "nav.integrations",
    },
  ];

  const handleNavClick = () => {
    // Close sidebar on mobile after navigation
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="flex h-16 items-center justify-between gap-2 px-4 border-b">
        <Link href={APP.home} className="min-w-0" aria-label="ARYX Orbit home">
          <AryxLogo size="sm" />
        </Link>
        {/* Close button on mobile */}
        {isMobile && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(false)}
            className="h-8 w-8 lg:hidden"
          >
            <X className="h-5 w-5" />
          </Button>
        )}
      </div>

      {/* Workspace Switcher */}
      <div className="p-3 border-b">
        <WorkspaceSwitcher />
      </div>

      <ScrollArea className="flex-1 px-3 py-3">
        <nav className="space-y-1">
          {mainNavItems.map((item) => {
            const isDisabled = item.requiresWorkspace && !workspaceId;
            return (
              <NavLink
                key={item.label}
                item={item}
                isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
                disabled={isDisabled}
                onClick={handleNavClick}
              />
            );
          })}
        </nav>

        <Separator className="my-3" />

        {isLoading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : workspaceId ? (
          <WorkspaceBoardTree
            workspaceId={workspaceId}
            workspaceRole={workspace?.role ?? null}
            onNavigate={handleNavClick}
          />
        ) : (
          <p className="px-3 py-2 text-xs text-muted-foreground">
            Select a workspace to see boards
          </p>
        )}

        {!isGuest && (
          <>
            <Separator className="my-3" />
            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wider text-foreground/65 hover:text-foreground"
            >
              {moreOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              More
            </button>
            {moreOpen && (
              <div className="space-y-1 pb-2">
                {workspaceId ? (
                  <>
                    <nav className="space-y-1">
                      {moreItems.map((item) => (
                        <NavLink
                          key={item.label}
                          item={item}
                          isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                          onClick={handleNavClick}
                        />
                      ))}
                      {phase2Items.map((item) => (
                        <NavLink
                          key={item.label}
                          item={item}
                          isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                          onClick={handleNavClick}
                        />
                      ))}
                    </nav>
                    <Separator className="my-2" />
                    <nav className="space-y-1">
                      {adminItems.map((item) => (
                        <NavLink
                          key={item.label}
                          item={item}
                          isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                          onClick={handleNavClick}
                        />
                      ))}
                      <NavLink
                        item={{
                          href: ws("webhooks"),
                          label: "Webhooks",
                          icon: Plug,
                          requiresWorkspace: true,
                          learnSpotId: "nav.webhooks",
                        }}
                        isActive={pathname.includes("/webhooks")}
                        onClick={handleNavClick}
                      />
                      <NavLink
                        item={{
                          href: ws("settings"),
                          label: "Settings",
                          icon: Settings,
                          requiresWorkspace: true,
                          learnSpotId: "nav.settings",
                        }}
                        isActive={pathname.includes("/settings")}
                        onClick={handleNavClick}
                      />
                    </nav>
                  </>
                ) : (
                  <p className="px-3 py-2 text-xs text-muted-foreground">
                    Select a workspace to access these features
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </ScrollArea>

      {/* Footer */}
      <div className="border-t p-3 space-y-3">
        <NavLink
          item={{
            href: APP.learn,
            label: "Learn",
            icon: BookOpen,
            learnSpotId: "nav.learn",
          }}
          isActive={pathname.startsWith("/learn")}
          onClick={handleNavClick}
        />
        <div className="flex items-center justify-between">
          <UserMenu />
          <ThemeToggle />
        </div>
      </div>
    </>
  );

  // Desktop sidebar - show on lg+ screens, hide on mobile/tablet
  // Mobile sidebar uses the drawer below
  return (
    <>
      {/* Desktop sidebar - visible on lg+ screens only */}
      <aside className="desktop-sidebar h-full w-64 flex-col border-r bg-card flex-shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile/Tablet sidebar drawer */}
      <AnimatePresence>
        {isSidebarOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
            />
            
            {/* Sidebar Drawer */}
            <motion.div
              id="mobile-sidebar"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={cn(
                "fixed inset-y-0 left-0 z-50 w-72 flex flex-col",
                "bg-card border-r shadow-2xl",
                "safe-area-left safe-area-top safe-area-bottom",
                "lg:hidden"
              )}
            >
              {sidebarContent}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

interface NavLinkProps {
  item: NavItem;
  isActive: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

function NavLink({ item, isActive, disabled, onClick }: NavLinkProps) {
  const Icon = item.icon;
  const [prefetch, setPrefetch] = useState(false);

  const rowClass = cn(
    "relative flex w-full items-center justify-between gap-3",
    "min-h-9 px-3 text-sm",
    "transition-colors duration-150",
    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
  );

  const label = (
    <>
      <span className="flex min-w-0 items-center gap-3">
        <Icon
          className={cn(
            "h-4 w-4 shrink-0",
            isActive ? "text-primary" : "text-muted-foreground"
          )}
        />
        <span className="truncate">{item.label}</span>
      </span>
      {item.badge && (
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-primary">
          {item.badge}
        </span>
      )}
    </>
  );

  const wrap = (node: ReactNode) =>
    item.learnSpotId ? (
      <LearnSpot id={item.learnSpotId} className="block w-full">
        {node}
      </LearnSpot>
    ) : (
      node
    );

  if (disabled) {
    return wrap(
      <div className={cn(rowClass, "cursor-not-allowed text-muted-foreground opacity-50")}>
        {label}
      </div>
    );
  }

  return wrap(
    <Link
      href={item.href}
      prefetch={prefetch ? null : false}
      onMouseEnter={() => setPrefetch(true)}
      onFocus={() => setPrefetch(true)}
      onClick={onClick}
      data-tour={item.tourId}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        rowClass,
        isActive
          ? "font-medium text-foreground"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {isActive && (
        <span
          aria-hidden
          className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 bg-primary"
        />
      )}
      {label}
    </Link>
  );
}
