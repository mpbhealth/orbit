import { describe, expect, it } from "vitest";
import {
  DEFAULT_DOCK_LAYOUT,
  DOCK_ACTION_DEFS,
  isDockIcon,
  overlayDockIcons,
  readStoredDockLayout,
  resolveDockIcon,
  withDockActionIcon,
  writeStoredDockLayout,
} from "@/lib/dock";

describe("command dock icons", () => {
  it("overlays saved icons onto the default actions", () => {
    const next = overlayDockIcons(DOCK_ACTION_DEFS, {
      collapsed: false,
      actions: [{ id: "search", enabled: true, position: 0, icon: "compass" }],
    });
    expect(next.find((action) => action.id === "search")?.icon).toBe("compass");
    expect(next.find((action) => action.id === "station")?.icon).toBe("home");
  });

  it("ignores unknown icon names", () => {
    const next = overlayDockIcons(DOCK_ACTION_DEFS, {
      collapsed: false,
      actions: [{ id: "search", enabled: true, position: 0, icon: "not-an-icon" }],
    });
    expect(next.find((action) => action.id === "search")?.icon).toBe("search");
    expect(isDockIcon("not-an-icon")).toBe(false);
    expect(resolveDockIcon("not-an-icon").displayName || resolveDockIcon("not-an-icon").name).toBeTruthy();
  });

  it("writes a full layout when one icon changes", () => {
    const layout = withDockActionIcon(DEFAULT_DOCK_LAYOUT, "quick-add", "star");
    expect(layout.actions).toHaveLength(DOCK_ACTION_DEFS.length);
    expect(layout.actions.find((action) => action.id === "quick-add")?.icon).toBe("star");
    expect(layout.actions.find((action) => action.id === "focus")?.icon).toBe("focus");
  });

  it("stores dock layouts per workspace", () => {
    const stored = writeStoredDockLayout(null, "ws-1", DEFAULT_DOCK_LAYOUT);
    const withIcon = withDockActionIcon(DEFAULT_DOCK_LAYOUT, "search", "compass");
    const next = writeStoredDockLayout(stored, "ws-2", withIcon);

    expect(readStoredDockLayout(next, "ws-1").actions.find((action) => action.id === "search")?.icon).toBe(
      "search"
    );
    expect(readStoredDockLayout(next, "ws-2").actions.find((action) => action.id === "search")?.icon).toBe(
      "compass"
    );
    expect(readStoredDockLayout(null, "ws-1")).toEqual(DEFAULT_DOCK_LAYOUT);
  });
});
