"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { listMyWorkspacesAction } from "@/lib/actions/workspaces";
import { useUser } from "./supabase-provider";
import { workspaceIdFromPath } from "@/lib/nav";
import { pickCurrentWorkspace } from "@/lib/workspaces/pick-current";
import type { WorkspaceWithRole } from "@/types/app.types";

interface WorkspaceContextType {
  workspaces: WorkspaceWithRole[];
  currentWorkspace: WorkspaceWithRole | null;
  setCurrentWorkspace: (workspace: WorkspaceWithRole | null) => void;
  isLoading: boolean;
  refreshWorkspaces: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

interface WorkspaceProviderProps {
  children: React.ReactNode;
  initialWorkspaceId?: string;
  initialWorkspaces?: WorkspaceWithRole[];
}

const STORAGE_KEY = "orbit-workspace-id";

/**
 * Workspace context provider
 * Manages workspace list and current workspace selection
 */
export function WorkspaceProvider({
  children,
  initialWorkspaceId,
  initialWorkspaces,
}: WorkspaceProviderProps) {
  const { user, isLoading: authLoading } = useUser();
  const pathname = usePathname();
  const urlWorkspaceId = workspaceIdFromPath(pathname);
  const [workspaces, setWorkspaces] = useState<WorkspaceWithRole[]>(
    initialWorkspaces ?? []
  );
  const [currentWorkspace, setCurrentWorkspaceState] = useState<WorkspaceWithRole | null>(
    () => pickCurrentWorkspace(initialWorkspaces ?? [], [initialWorkspaceId, urlWorkspaceId])
  );
  const [isLoading, setIsLoading] = useState(!initialWorkspaces);

  /**
   * Fetch all workspaces for the current user.
   * Uses the server action (cookie session) so chrome still loads when the
   * browser Supabase client has not caught up after login.
   */
  const fetchWorkspaces = useCallback(async () => {
    if (authLoading) return;

    try {
      const workspacesWithRoles = await listMyWorkspacesAction();

      setWorkspaces(workspacesWithRoles);

      if (workspacesWithRoles.length > 0) {
        const savedId =
          typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        setCurrentWorkspaceState((current) =>
          pickCurrentWorkspace(workspacesWithRoles, [
            initialWorkspaceId,
            urlWorkspaceId,
            savedId,
            current?.id,
          ])
        );
      } else {
        setCurrentWorkspaceState(null);
      }
    } catch (error) {
      console.error("Error fetching workspaces:", error);
    } finally {
      setIsLoading(false);
    }
  }, [authLoading, initialWorkspaceId, urlWorkspaceId, user?.id]);

  /**
   * Set current workspace and persist to localStorage
   */
  const setCurrentWorkspace = useCallback((workspace: WorkspaceWithRole | null) => {
    setCurrentWorkspaceState(workspace);
    if (workspace && typeof window !== "undefined") {
      localStorage.setItem(STORAGE_KEY, workspace.id);
    }
  }, []);

  /**
   * Refresh workspaces list
   */
  const refreshWorkspaces = useCallback(async () => {
    setIsLoading(true);
    await fetchWorkspaces();
  }, [fetchWorkspaces]);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        currentWorkspace,
        setCurrentWorkspace,
        isLoading,
        refreshWorkspaces,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

/**
 * Hook to access workspace context
 */
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (context === undefined) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return context;
}

export function useWorkspaceOptional() {
  return useContext(WorkspaceContext);
}

/**
 * Hook to get current workspace
 */
export function useCurrentWorkspace() {
  const { currentWorkspace, isLoading } = useWorkspace();
  return { workspace: currentWorkspace, isLoading };
}
