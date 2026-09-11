import type { WorkspaceWithRole } from "@/types/app.types";

/**
 * Pick the workspace the chrome should treat as current.
 * First matching preferred id wins; otherwise the first workspace.
 */
export function pickCurrentWorkspace(
  workspaces: WorkspaceWithRole[],
  preferredIds: Array<string | null | undefined>
): WorkspaceWithRole | null {
  if (workspaces.length === 0) return null;
  for (const id of preferredIds) {
    if (!id) continue;
    const match = workspaces.find((workspace) => workspace.id === id);
    if (match) return match;
  }
  return workspaces[0];
}
