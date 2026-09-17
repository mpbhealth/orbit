"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings,
  LayoutDashboard,
  Zap,
  FileStack,
  Upload,
  Eye,
  MessageSquare,
  Mail,
  Calendar,
  Loader2,
  Link as LinkIcon,
  Wrench,
  Plug,
  X,
  Megaphone,
  Trash2,
  BookOpen,
  FileText,
  User,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeft,
} from "lucide-react";
import { AryxLogo } from "@/components/brand/aryx-logo";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { WorkspaceSwitcher } from "./workspace-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { useCurrentWorkspace } from "@/providers/workspace-provider";
import { useMobile } from "@/providers/mobile-provider";
import { APP, workspacePath } from "@/lib/nav";
import {
  SIDEBAR_FAVORITES_EVENT,
  SIDEBAR_MORE_EVENT,
} from "@/lib/nav/sidebar-events";
import { rememberBoardFromPath } from "@/lib/workspaces/last-board";
import { WorkspaceBoardTree } from "./workspace-board-tree";
import { MobileRailSection } from "./workspace-rail";
import { getDockPrefs, toggleSidebarCollapsed } from "@/lib/actions/dock";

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
  const { isDesktop, isSidebarOpen, setSidebarOpen } = useMobile();

  const workspaceId = workspace?.id;
  const isGuest = Boolean(workspace?.isGuest);
  const ws = (page: string) => (workspaceId ? workspacePath(workspaceId, page) : "");
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    rememberBoardFromPath(pathname);
  }, [pathname]);

  useEffect(() => {
    if (!workspaceId) return;
    void getDockPrefs(workspaceId).then((layout) => {
      setCollapsed(Boolean(layout.sidebarCollapsed));
    });
  }, [workspaceId]);

  useEffect(() => {
    const openMore = () => setMoreOpen(true);
    const showFavorites = () => {
      document.getElementById("nav-favorites")?.scrollIntoView({ block: "nearest" });
    };
    window.addEventListener(SIDEBAR_MORE_EVENT, openMore);
    window.addEventListener(SIDEBAR_FAVORITES_EVENT, showFavorites);
    return () => {
      window.removeEventListener(SIDEBAR_MORE_EVENT, openMore);
      window.removeEventListener(SIDEBAR_FAVORITES_EVENT, showFavorites);
    };
  }, []);

  const moreItems: NavItem[] = [
    {
      href: APP.myWork,
      label: "My Work",
      icon: User,
      learnSpotId: "nav.my-work",
      tourId: "nav-my-work",
    },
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
    if (!isDesktop) {
      setSidebarOpen(false);
    }
  };

  const persistCollapsed = (next: boolean) => {
    setCollapsed(next);
    if (workspaceId) {
      void toggleSidebarCollapsed(workspaceId, next);
    }
  };

  const sidebarContent = (opts: { compact: boolean; includeRail: boolean }) => (
    <>
      <div className={cn("flex h-14 items-center justify-between gap-2 border-b", opts.compact ? "px-2" : "px-3")}>
        {!opts.compact && (
          <Link href={APP.home} className="min-w-0" aria-label="ARYX Orbit home">
            <AryxLogo size="sm" />
          </Link>
        )}
        {!isDesktop && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(false)}
            className="h-10 w-10 lg:hidden"
            aria-label="Close workspace menu"
          >
            <X className="h-5 w-5" />
          </Button>
        )}
        {isDesktop && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label={opts.compact ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => persistCollapsed(!opts.compact)}
          >
            {opts.compact ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <div className={cn("border-b", opts.compact ? "p-2" : "p-3")}>
        <WorkspaceSwitcher compact={opts.compact} />
      </div>

      <div
        data-testid="sidebar-nav-scroll"
        className={cn(
          "min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain orbit-scrollbar py-3",
          opts.compact ? "px-1" : "px-3"
        )}
      >
        {opts.includeRail && (
          <>
            <MobileRailSection onNavigate={handleNavClick} />
            <Separator className="my-3" />
          </>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : workspaceId ? (
          <WorkspaceBoardTree
            key={workspaceId}
            workspaceId={workspaceId}
            workspaceRole={workspace?.role ?? null}
            onNavigate={handleNavClick}
            compact={opts.compact}
          />
        ) : (
          !opts.compact && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              Select a workspace to see boards
            </p>
          )
        )}

        {!isGuest && !opts.compact && (
          <>
            <Separator className="my-3" />
            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wider text-foreground/65 hover:text-foreground"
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
      </div>

      <div className={cn("border-t space-y-3", opts.compact ? "p-2" : "p-3")}>
        {!opts.compact && (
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
        )}
        <div className={cn("flex items-center", opts.compact ? "flex-col gap-2" : "justify-between")}>
          <UserMenu />
          <ThemeToggle />
        </div>
      </div>
    </>
  );

  return (
    <>
      <aside
        className={cn(
          "desktop-sidebar h-full min-h-0 flex-col border-r bg-card flex-shrink-0",
          collapsed ? "w-14" : "w-80"
        )}
      >
        {sidebarContent({ compact: collapsed, includeRail: false })}
      </aside>

      <AnimatePresence>
        {isSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-[45] bg-black/60 backdrop-blur-sm lg:hidden"
            />

            <motion.div
              id="mobile-sidebar"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={cn(
                "fixed inset-y-0 left-0 z-50 flex w-[min(20rem,100vw)] flex-col",
                "bg-card border-r shadow-2xl",
                "safe-area-left safe-area-top safe-area-bottom",
                "lg:hidden"
              )}
            >
              {sidebarContent({ compact: false, includeRail: true })}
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
