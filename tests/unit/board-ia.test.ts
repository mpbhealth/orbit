import { describe, expect, it } from "vitest";
import {
  isBoardColor,
  isBoardIcon,
  isBoardVisibility,
  visibilityLabel,
} from "@/lib/boards/appearance";
import { canEditBoardSettings } from "@/lib/utils/permissions";

describe("board appearance", () => {
  it("accepts only the shipped visibility values", () => {
    expect(isBoardVisibility("workspace")).toBe(true);
    expect(isBoardVisibility("private")).toBe(true);
    expect(isBoardVisibility("shareable")).toBe(true);
    expect(isBoardVisibility("public")).toBe(false);
  });

  it("accepts hex colors and known icons", () => {
    expect(isBoardColor("#10b981")).toBe(true);
    expect(isBoardColor("green")).toBe(false);
    expect(isBoardIcon("rocket")).toBe(true);
    expect(isBoardIcon("spaceship")).toBe(false);
  });

  it("labels visibility for the boards list", () => {
    expect(visibilityLabel("private")).toBe("Private");
    expect(visibilityLabel("workspace")).toBe("Workspace");
  });
});

describe("board settings permission", () => {
  it("lets creators and workspace admins manage a board", () => {
    expect(canEditBoardSettings("member", "user-1", "user-1")).toBe(true);
    expect(canEditBoardSettings("admin", "user-1", "user-2")).toBe(true);
    expect(canEditBoardSettings("member", "user-1", "user-2")).toBe(false);
  });
});
