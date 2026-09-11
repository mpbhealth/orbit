"use client";

import { useRouter } from "next/navigation";
import { LogOut, Settings, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUser } from "@/providers/supabase-provider";
import { useWorkspace } from "@/providers/workspace-provider";
import { logout } from "@/lib/actions/auth";
import { APP, workspacePath } from "@/lib/nav";

export function UserMenu() {
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();
  const { user, isLoading } = useUser();

  const initials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : "?";

  const displayName = user?.user_metadata?.full_name || user?.email || "User";

  if (isLoading) {
    return (
      <Button variant="ghost" size="sm" className="gap-2" disabled>
        <Avatar className="h-6 w-6">
          <AvatarFallback className="text-xs">...</AvatarFallback>
        </Avatar>
      </Button>
    );
  }

  const handleLogout = async () => {
    const result = await logout();
    window.location.replace(result.redirectTo ?? "/login");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <Avatar className="h-6 w-6">
            <AvatarImage
              src={user?.user_metadata?.avatar_url}
              alt={displayName}
            />
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <span className="text-sm truncate max-w-[120px]">{displayName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium">{displayName}</p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push(APP.profile)}>
          <User className="mr-2 h-4 w-4" />
          Profile
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            router.push(
              currentWorkspace
                ? workspacePath(currentWorkspace.id, "settings")
                : APP.home
            )
          }
        >
          <Settings className="mr-2 h-4 w-4" />
          Workspace settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleLogout} className="text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

