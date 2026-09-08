import { describe, it, expect } from "vitest";
import { isWorkspaceHref, roleAtLeast } from "@/lib/auth/tenant";

describe("roleAtLeast", () => {
  it("allows owner for every minimum role", () => {
    expect(roleAtLeast("owner", "viewer")).toBe(true);
    expect(roleAtLeast("owner", "member")).toBe(true);
    expect(roleAtLeast("owner", "admin")).toBe(true);
    expect(roleAtLeast("owner", "owner")).toBe(true);
  });

  it("denies viewer for member or higher", () => {
    expect(roleAtLeast("viewer", "viewer")).toBe(true);
    expect(roleAtLeast("viewer", "member")).toBe(false);
    expect(roleAtLeast("viewer", "admin")).toBe(false);
    expect(roleAtLeast("viewer", "owner")).toBe(false);
  });

  it("allows admin for admin and below, not owner", () => {
    expect(roleAtLeast("admin", "member")).toBe(true);
    expect(roleAtLeast("admin", "admin")).toBe(true);
    expect(roleAtLeast("admin", "owner")).toBe(false);
  });

  it("denies missing roles", () => {
    expect(roleAtLeast(undefined, "viewer")).toBe(false);
  });
});

describe("isWorkspaceHref", () => {
  const workspaceId = "98cec9ac-6aaa-4412-a24f-d0eedc3dc9b1";

  it("allows same-workspace paths and global Learn/home routes", () => {
    expect(isWorkspaceHref(`/workspaces/${workspaceId}/mail`, workspaceId)).toBe(true);
    expect(isWorkspaceHref(`/workspaces/${workspaceId}`, workspaceId)).toBe(true);
    expect(isWorkspaceHref("/learn/quicklinks.galaxy", workspaceId)).toBe(true);
    expect(isWorkspaceHref("/my-work", workspaceId)).toBe(true);
    expect(isWorkspaceHref("/home", workspaceId)).toBe(true);
  });

  it("rejects other workspaces and off-app URLs", () => {
    expect(isWorkspaceHref("/workspaces/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/mail", workspaceId)).toBe(false);
    expect(isWorkspaceHref("https://evil.example/workspaces/" + workspaceId, workspaceId)).toBe(false);
    expect(isWorkspaceHref("//evil.example", workspaceId)).toBe(false);
  });
});
