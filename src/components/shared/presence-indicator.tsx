"use client";

import { cn } from "@/lib/utils/cn";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { PresenceUser } from "@/lib/hooks/use-presence";

interface PresenceIndicatorProps {
  /** Whether the user is online */
  isOnline?: boolean;
  /** Size of the indicator */
  size?: "sm" | "md" | "lg";
  /** Additional class names */
  className?: string;
}

/**
 * Simple online status indicator dot
 */
export function PresenceIndicator({
  isOnline = false,
  size = "sm",
  className,
}: PresenceIndicatorProps) {
  const sizeClasses = {
    sm: "h-2 w-2",
    md: "h-2.5 w-2.5",
    lg: "h-3 w-3",
  };

  return (
    <span
      className={cn(
        "inline-block rounded-full border-2 border-background",
        sizeClasses[size],
        isOnline ? "bg-success" : "bg-muted-foreground/50",
        isOnline && "animate-pulse",
        className
      )}
      aria-label={isOnline ? "Online" : "Offline"}
    />
  );
}

interface OnlineAvatarProps {
  user: PresenceUser | { id: string; fullName?: string | null; avatarUrl?: string | null };
  isOnline?: boolean;
  size?: "sm" | "md" | "lg";
  showTooltip?: boolean;
  className?: string;
}

/**
 * Avatar with online presence indicator
 */
export function OnlineAvatar({
  user,
  isOnline = false,
  size = "md",
  showTooltip = true,
  className,
}: OnlineAvatarProps) {
  const sizeClasses = {
    sm: "h-6 w-6",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  };

  const indicatorPosition = {
    sm: "-right-0.5 -bottom-0.5",
    md: "-right-0.5 -bottom-0.5",
    lg: "-right-1 -bottom-1",
  };

  const getInitials = (name?: string | null) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const avatarContent = (
    <div className={cn("relative inline-block", className)}>
      <Avatar className={sizeClasses[size]}>
        <AvatarImage 
          src={('avatarUrl' in user ? user.avatarUrl : user.avatarUrl) || undefined} 
          alt={('fullName' in user ? user.fullName : user.fullName) || "User"} 
        />
        <AvatarFallback className="text-xs">
          {getInitials('fullName' in user ? user.fullName : user.fullName)}
        </AvatarFallback>
      </Avatar>
      <span
        className={cn(
          "absolute block rounded-full border-2 border-background",
          indicatorPosition[size],
          size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5",
          isOnline ? "bg-success" : "bg-muted-foreground/50"
        )}
      />
    </div>
  );

  if (!showTooltip) {
    return avatarContent;
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{avatarContent}</TooltipTrigger>
        <TooltipContent>
          <p className="font-medium">
            {('fullName' in user ? user.fullName : user.fullName) || "Unknown User"}
          </p>
          <p className="text-xs text-muted-foreground">
            {isOnline ? "Online now" : "Offline"}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface OnlineUsersBarProps {
  users: PresenceUser[];
  maxDisplay?: number;
  className?: string;
}

/**
 * Horizontal bar showing online users with stacked avatars
 */
export function OnlineUsersBar({
  users,
  maxDisplay = 5,
  className,
}: OnlineUsersBarProps) {
  const displayUsers = users.slice(0, maxDisplay);
  const remainingCount = users.length - maxDisplay;

  if (users.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="text-xs text-muted-foreground">{users.length} online</span>
      <div className="flex -space-x-2">
        {displayUsers.map((user) => (
          <OnlineAvatar
            key={user.id}
            user={user}
            isOnline
            size="sm"
            className="ring-2 ring-background"
          />
        ))}
        {remainingCount > 0 && (
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-xs font-medium ring-2 ring-background">
            +{remainingCount}
          </div>
        )}
      </div>
    </div>
  );
}

