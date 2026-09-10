"use client";

import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { listMyWorkspacesAction } from "@/lib/actions/workspaces";
import { useUser } from "./supabase-provider";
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
}

const STORAGE_KEY = "orbit-workspace-id";

/**
 * Workspace context provider
 * Manages workspace list and current workspace selection
 */
export function WorkspaceProvider({ children, initialWorkspaceId }: WorkspaceProviderProps) {
  const { user } = useUser();
  const [workspaces, setWorkspaces] = useState<WorkspaceWithRole[]>([]);
  const [currentWorkspace, setCurrentWorkspaceState] = useState<WorkspaceWithRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  /**
   * Fetch all workspaces for the current user
   */
  const fetchWorkspaces = useCallback(async () => {
    if (!user) {
      setWorkspaces([]);
      setCurrentWorkspaceState(null);
      setIsLoading(false);
      return;
    }

    try {
      const workspacesWithRoles = await listMyWorkspacesAction();

      setWorkspaces(workspacesWithRoles);

      // Determine which workspace to set as current
      if (workspacesWithRoles.length > 0) {
        // Priority: URL param > localStorage > first workspace
        const savedId = typeof window !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
        const targetId = initialWorkspaceId || savedId;

        const targetWorkspace = targetId
          ? workspacesWithRoles.find((w) => w.id === targetId)
          : null;

        setCurrentWorkspaceState(targetWorkspace || workspacesWithRoles[0]);
      }
    } catch (error) {
      console.error("Error fetching workspaces:", error);
    } finally {
      setIsLoading(false);
    }
  }, [user, initialWorkspaceId]);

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

  // Fetch workspaces on mount and when user changes
  useEffect(() => {
    fetchWorkspaces();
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

/**
 * Hook to get current workspace
 */
export function useCurrentWorkspace() {
  const { currentWorkspace, isLoading } = useWorkspace();
  return { workspace: currentWorkspace, isLoading };
}

