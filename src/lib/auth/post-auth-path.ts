import { workspacePath } from "@/lib/nav";
import { getUserWorkspaces } from "@/lib/db/workspaces";
import { isSafeInternalPath } from "@/lib/auth/safe-path";

/**
 * After sign-in, honor an explicit safe redirect. `/home` (or anything
 * unsafe) opens the default workspace Station, or /home if none exist.
 */
export async function resolvePostAuthPath(requested: unknown): Promise<string> {
  if (typeof requested === "string" && requested !== "/home" && isSafeInternalPath(requested)) {
    return requested;
  }

  const workspaces = await getUserWorkspaces();
  if (workspaces.length === 0) return "/home";
  return workspacePath(workspaces[0].id, "station");
}
