import { describe, expect, it } from "vitest";
import {
  guestAllowedWorkspacePath,
  normalizeGuestEmail,
  safePostAuthPath,
} from "@/lib/auth/guest-paths";

describe("guest access helpers", () => {
  it("normalizes invite emails", () => {
    expect(normalizeGuestEmail("  Ada@Aryx.pro ")).toBe("ada@aryx.pro");
  });

  it("lets guests open invited boards and linked docs only", () => {
    const workspaceId = "ws-1";
    expect(guestAllowedWorkspacePath(`/workspaces/${workspaceId}/boards`, workspaceId)).toBe(true);
    expect(
      guestAllowedWorkspacePath(`/workspaces/${workspaceId}/boards/board-1`, workspaceId)
    ).toBe(true);
    expect(
      guestAllowedWorkspacePath(`/workspaces/${workspaceId}/docs/doc-1`, workspaceId)
    ).toBe(true);
    expect(guestAllowedWorkspacePath(`/workspaces/${workspaceId}/docs`, workspaceId)).toBe(false);
    expect(guestAllowedWorkspacePath(`/workspaces/${workspaceId}/settings`, workspaceId)).toBe(
      false
    );
    expect(guestAllowedWorkspacePath(`/workspaces/${workspaceId}/station`, workspaceId)).toBe(
      false
    );
  });

  it("rejects open redirects after login", () => {
    expect(safePostAuthPath("/join/guest/abc")).toBe("/join/guest/abc");
    expect(safePostAuthPath("https://evil.test")).toBe("/home");
    expect(safePostAuthPath("//evil.test")).toBe("/home");
    expect(safePostAuthPath("/login")).toBe("/home");
  });
});
