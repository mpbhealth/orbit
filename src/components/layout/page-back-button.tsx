"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { parentAppPath, workspaceIdFromPath } from "@/lib/nav";
import { useWorkspace } from "@/providers/workspace-provider";
import { cn } from "@/lib/utils/cn";

const WORKSPACE_STORAGE_KEY = "orbit-workspace-id";

function useParentAppHref(): string | null {
  const pathname = usePathname();
  const { currentWorkspace } = useWorkspace();
  const storedId =
    typeof window !== "undefined"
      ? window.localStorage.getItem(WORKSPACE_STORAGE_KEY)
      : null;

  return parentAppPath(
    pathname,
    workspaceIdFromPath(pathname) ?? currentWorkspace?.id ?? storedId
  );
}

export function PageBackButton({ className }: { className?: string }) {
  const href = useParentAppHref();
  if (!href) return null;

  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      className={cn("h-8 shrink-0 gap-1.5 px-2 text-muted-foreground", className)}
    >
      <Link href={href} aria-label="Go back">
        <ArrowLeft className="h-4 w-4" />
        <span className="hidden sm:inline">Back</span>
      </Link>
    </Button>
  );
}

export function PageBackBar({ className }: { className?: string }) {
  const href = useParentAppHref();
  if (!href) return null;

  return (
    <div
      className={cn(
        "flex h-10 shrink-0 items-center border-b bg-card px-3 sm:px-4 lg:px-6",
        className
      )}
    >
      <PageBackButton />
    </div>
  );
}
