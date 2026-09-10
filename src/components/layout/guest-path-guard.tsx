"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { guestAllowedWorkspacePath } from "@/lib/auth/guest-paths";
import { workspacePath } from "@/lib/nav";

export function GuestPathGuard({
  isGuest,
  workspaceId,
  children,
}: {
  isGuest: boolean;
  workspaceId: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!isGuest) return;
    if (!guestAllowedWorkspacePath(pathname, workspaceId)) {
      router.replace(workspacePath(workspaceId, "boards"));
    }
  }, [isGuest, pathname, workspaceId, router]);

  return children;
}
