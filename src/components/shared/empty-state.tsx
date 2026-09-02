"use client";

import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  /** Secondary action (optional) */
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  /** Visual variant for theming */
  variant?: "default" | "orbit" | "minimal";
  learnHref?: string;
  learnLabel?: string;
  className?: string;
}

/**
 * Empty state component for when there's no data to display
 * Supports multiple visual variants for different contexts
 */
export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  variant = "default",
  learnHref,
  learnLabel = "Learn more",
  className,
}: EmptyStateProps) {
  const learnButton = learnHref ? (
    <Button variant="outline" asChild>
      <Link href={learnHref}>{learnLabel}</Link>
    </Button>
  ) : null;
  if (variant === "orbit") {
    return (
      <div
        className={cn(
          "relative flex flex-col items-center justify-center py-16 text-center",
          className
        )}
      >
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        </div>

        <div className="relative">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 mb-6">
            <span className="[&_svg]:h-10 [&_svg]:w-10 text-primary">{icon}</span>
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">{title}</h3>
          <p className="text-muted-foreground max-w-md mx-auto mb-6">{description}</p>
          
          <div className="flex items-center justify-center gap-3">
            {action && (
              <Button onClick={action.onClick} className="gap-2">
                {action.label}
              </Button>
            )}
            {secondaryAction && (
              <Button variant="outline" onClick={secondaryAction.onClick}>
                {secondaryAction.label}
              </Button>
            )}
            {learnButton}
          </div>
        </div>
      </div>
    );
  }

  if (variant === "minimal") {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center py-12 text-center",
          className
        )}
      >
        <span className="mb-4 text-muted-foreground/50 [&_svg]:h-12 [&_svg]:w-12">{icon}</span>
        <h3 className="text-base font-medium text-muted-foreground mb-1">{title}</h3>
        <p className="text-sm text-muted-foreground/70 max-w-xs">{description}</p>
        {action && (
          <Button variant="ghost" size="sm" onClick={action.onClick} className="mt-4">
            {action.label}
          </Button>
        )}
        {learnHref && (
          <Button variant="ghost" size="sm" asChild className="mt-2">
            <Link href={learnHref}>{learnLabel}</Link>
          </Button>
        )}
      </div>
    );
  }

  // Default variant
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center bg-card/50",
        className
      )}
    >
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-muted">
        <span className="text-muted-foreground [&_svg]:h-7 [&_svg]:w-7">{icon}</span>
      </div>
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground max-w-sm">{description}</p>
      
      <div className="flex items-center gap-3 mt-6">
        {action && (
          <Button onClick={action.onClick}>
            {action.label}
          </Button>
        )}
        {secondaryAction && (
          <Button variant="outline" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
        {learnButton}
      </div>
    </div>
  );
}

