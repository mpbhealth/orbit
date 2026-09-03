import { describe, expect, it } from "vitest";
import {
  APP,
  boardFormEditPath,
  boardFormsPath,
  boardPath,
  lessonPath,
  publicFormPath,
  resolveTryPath,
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
