import { describe, expect, it } from "vitest";
import { pickCurrentWorkspace } from "@/lib/workspaces/pick-current";
import { isSafeInternalPath } from "@/lib/auth/safe-path";
import { safePostAuthPath } from "@/lib/auth/guest-paths";
import type { WorkspaceWithRole } from "@/types/app.types";

function workspace(id: string, name = id): WorkspaceWithRole {
  return {
    id,
    name,
    created_by: "user-1",
    created_at: "2026-01-01T00:00:00Z",
    training_mode: false,
    accounts_org_id: null,
    role: "admin",
  };
}

describe("post-login workspace chrome", () => {
  it("uses the first workspace as the default when nothing is preferred", () => {
    const workspaces = [workspace("ws-a", "Alpha"), workspace("ws-b", "Beta")];
    expect(pickCurrentWorkspace(workspaces, [])?.id).toBe("ws-a");
  });

  it("prefers the URL workspace, then a saved id", () => {
    const workspaces = [workspace("ws-a"), workspace("ws-b"), workspace("ws-c")];
    expect(pickCurrentWorkspace(workspaces, ["ws-c", "ws-b"])?.id).toBe("ws-c");
    expect(pickCurrentWorkspace(workspaces, [null, "ws-b"])?.id).toBe("ws-b");
  });

  it("returns null when the user has no workspaces yet", () => {
    expect(pickCurrentWorkspace([], ["ws-a"])).toBeNull();
  });

  it("keeps explicit post-auth paths and rejects login loops", () => {
    expect(safePostAuthPath("/workspaces/ws-a/station")).toBe(
      "/workspaces/ws-a/station"
    );
    expect(safePostAuthPath("/login")).toBe("/home");
    expect(safePostAuthPath(null)).toBe("/home");
    expect(isSafeInternalPath("/auth/update-password")).toBe(true);
    expect(isSafeInternalPath("https://evil.test")).toBe(false);
  });
});
