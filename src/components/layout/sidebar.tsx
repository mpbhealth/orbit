"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Bell,
  Settings,
  LayoutDashboard,
  Zap,
  FileStack,
  Filter,
  Orbit,
  User,
  MessageSquare,
  Calendar,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { WorkspaceSwitcher } from "./workspace-switcher";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { useCurrentWorkspace } from "@/providers/workspace-provider";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
  badge?: string;
}

export function Sidebar() {
  const pathname = usePathname();
  const { workspace } = useCurrentWorkspace();

  const workspaceId = workspace?.id;
  const basePath = workspaceId ? `/workspaces/${workspaceId}` : "";

  const mainNavItems: NavItem[] = [
    {
      href: "/my-work",
      label: "My Work",
      icon: User,
    },
    {
      href: `${basePath}/boards`,
      label: "Boards",
      icon: LayoutGrid,
    },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
    },
  ];

  const phase2Items: NavItem[] = [
    {
      href: `${basePath}/messages`,
      label: "Messages",
      icon: MessageSquare,
    },
    {
      href: `${basePath}/dashboard`,
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      href: `${basePath}/automations`,
      label: "Automations",
      icon: Zap,
    },
    {
      href: `${basePath}/calendar`,
      label: "Calendar",
      icon: Calendar,
    },
    {
      href: `${basePath}/templates`,
      label: "Templates",
      icon: FileStack,
    },
  ];

  return (
    <div className="flex h-full w-64 flex-col border-r bg-card">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 px-4 border-b">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Orbit className="h-5 w-5" />
        </div>
        <span className="font-semibold text-lg">Orbit</span>
      </div>

      {/* Workspace Switcher */}
      <div className="p-3 border-b">
        <WorkspaceSwitcher />
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {mainNavItems.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
            />
          ))}
        </nav>

        <Separator className="my-4" />

        <div className="mb-2">
          <p className="px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Workspace
          </p>
        </div>
        <nav className="space-y-1">
          {phase2Items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
            />
          ))}
        </nav>

        <Separator className="my-4" />

        <nav className="space-y-1">
          <NavLink
            item={{
              href: `${basePath}/settings`,
              label: "Settings",
              icon: Settings,
            }}
            isActive={pathname.includes("/settings")}
          />
        </nav>
      </ScrollArea>

      {/* Footer */}
      <div className="border-t p-3 space-y-3">
        <div className="flex items-center justify-between">
          <UserMenu />
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
}

interface NavLinkProps {
  item: NavItem;
  isActive: boolean;
  disabled?: boolean;
}

function NavLink({ item, isActive, disabled }: NavLinkProps) {
  const Icon = item.icon;

  if (disabled) {
    return (
      <div
        className={cn(
          "flex items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground opacity-60 cursor-not-allowed"
        )}
      >
        <div className="flex items-center gap-3">
          <Icon className="h-4 w-4" />
          <span>{item.label}</span>
        </div>
        {item.badge && (
          <span className="text-xs bg-muted px-1.5 py-0.5 rounded">
            {item.badge}
          </span>
        )}
      </div>
    );
  }

  return (
    <Link href={item.href}>
      <Button
        variant={isActive ? "secondary" : "ghost"}
        className={cn(
          "w-full justify-start gap-3",
          isActive && "bg-accent font-medium"
        )}
      >
        <Icon className="h-4 w-4" />
        <span>{item.label}</span>
        {item.badge && (
          <span className="ml-auto text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
            {item.badge}
          </span>
        )}
      </Button>
    </Link>
  );
}

