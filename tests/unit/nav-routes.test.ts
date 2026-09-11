import { describe, expect, it } from "vitest";
import {
  APP,
  boardFormEditPath,
  boardFormsPath,
  boardPath,
  lessonPath,
  parentAppPath,
  publicFormPath,
  resolveTryPath,
  workspaceIdFromPath,
  workspacePath,
} from "@/lib/nav";

describe("nav routes", () => {
  it("builds workspace and board hrefs that match live pages", () => {
    expect(workspacePath("ws-1", "station")).toBe("/workspaces/ws-1/station");
    expect(workspacePath("ws-1", "/settings")).toBe("/workspaces/ws-1/settings");
    expect(boardPath("ws-1", "b-1")).toBe("/workspaces/ws-1/boards/b-1");
    expect(boardPath("ws-1", "b-1", "kanban")).toBe("/workspaces/ws-1/boards/b-1/kanban");
    expect(boardFormsPath("ws-1", "b-1")).toBe("/workspaces/ws-1/boards/b-1/forms");
    expect(boardFormEditPath("ws-1", "b-1", "f-1")).toBe(
      "/workspaces/ws-1/boards/b-1/forms/f-1/edit"
    );
    expect(publicFormPath("intake")).toBe("/forms/intake");
    expect(lessonPath("boards.table")).toBe("/learn/boards.table");
  });

  it("resolves Learn tryPaths to real app or workspace hrefs", () => {
    expect(resolveTryPath("/my-work")).toBe(APP.myWork);
    expect(resolveTryPath("/profile")).toBe(APP.profile);
    expect(resolveTryPath("/station", "ws-1")).toBe("/workspaces/ws-1/station");
    expect(resolveTryPath("/admin/broadcasts", "ws-1")).toBe(
      "/workspaces/ws-1/admin/broadcasts"
    );
    expect(resolveTryPath("/station")).toBeNull();
  });
});

describe("parentAppPath", () => {
  it("hides back on app and workspace roots", () => {
    expect(parentAppPath("/")).toBeNull();
    expect(parentAppPath("/home")).toBeNull();
    expect(parentAppPath("/workspaces/ws-1/station")).toBeNull();
    expect(parentAppPath("/workspaces/ws-1/onboarding")).toBeNull();
  });

  it("sends global pages to the current station when a workspace is known", () => {
    expect(parentAppPath("/notifications", "ws-1")).toBe("/workspaces/ws-1/station");
    expect(parentAppPath("/my-work", "ws-1")).toBe("/workspaces/ws-1/station");
    expect(parentAppPath("/learn", "ws-1")).toBe("/workspaces/ws-1/station");
    expect(parentAppPath("/profile")).toBe(APP.home);
    expect(parentAppPath("/learn/boards.table")).toBe(APP.learn);
  });

  it("walks workspace pages up one level", () => {
    expect(parentAppPath("/workspaces/ws-1/boards")).toBe("/workspaces/ws-1/station");
    expect(parentAppPath("/workspaces/ws-1/boards/b-1")).toBe("/workspaces/ws-1/boards");
    expect(parentAppPath("/workspaces/ws-1/boards/b-1/kanban")).toBe(
      "/workspaces/ws-1/boards/b-1"
    );
    expect(parentAppPath("/workspaces/ws-1/boards/b-1/forms")).toBe(
      "/workspaces/ws-1/boards/b-1"
    );
    expect(parentAppPath("/workspaces/ws-1/boards/b-1/forms/f-1/edit")).toBe(
      "/workspaces/ws-1/boards/b-1/forms"
    );
    expect(parentAppPath("/workspaces/ws-1/docs/d-1")).toBe("/workspaces/ws-1/docs");
    expect(parentAppPath("/workspaces/ws-1/templates/t-1/edit")).toBe(
      "/workspaces/ws-1/templates"
    );
    expect(parentAppPath("/workspaces/ws-1/settings")).toBe("/workspaces/ws-1/station");
    expect(parentAppPath("/workspaces/ws-1/admin/tools")).toBe("/workspaces/ws-1/station");
  });

  it("reads a workspace id from the path", () => {
    expect(workspaceIdFromPath("/workspaces/ws-1/calendar")).toBe("ws-1");
    expect(workspaceIdFromPath("/notifications")).toBeNull();
  });
});
