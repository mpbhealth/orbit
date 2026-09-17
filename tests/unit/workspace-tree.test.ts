import { describe, expect, it } from "vitest";
import {
  applySiblingBoardOrder,
  boardsForSidebar,
  favoriteBoards,
  filterNavTree,
  groupBoardsForNav,
  mergeOrderedIds,
  moveIdInOrder,
} from "@/lib/nav/workspace-tree";
import { lastBoardStorageKey } from "@/lib/workspaces/last-board";

const folders = [
  { id: "f-1", name: "Final Adjustments" },
  { id: "f-2", name: "Bugs" },
];

const boards = [
  { id: "b-1", name: "Member Portal", folder_id: "f-1", color: null, icon: null },
  { id: "b-2", name: "Landing Page", folder_id: "f-1", color: null, icon: null },
  { id: "b-3", name: "Intake", folder_id: null, color: null, icon: null },
];

describe("groupBoardsForNav", () => {
  it("nests boards under folders and keeps unfiled separate", () => {
    const tree = groupBoardsForNav(folders, boards);
    expect(tree.folders[0].boards.map((board) => board.id)).toEqual(["b-1", "b-2"]);
    expect(tree.unfiled.map((board) => board.id)).toEqual(["b-3"]);
  });
});

describe("filterNavTree", () => {
  it("matches board names and keeps their folder", () => {
    const tree = filterNavTree(folders, boards, "landing");
    expect(tree.folders).toHaveLength(1);
    expect(tree.folders[0].folder.name).toBe("Final Adjustments");
    expect(tree.folders[0].boards.map((board) => board.name)).toEqual(["Landing Page"]);
    expect(tree.unfiled).toEqual([]);
  });

  it("shows every board in a folder when the folder name matches", () => {
    const tree = filterNavTree(folders, boards, "bugs");
    expect(tree.folders[0].folder.name).toBe("Bugs");
    expect(tree.folders[0].boards).toEqual([]);
    expect(tree.unfiled).toEqual([]);
  });
});

describe("boardsForSidebar", () => {
  it("hides imported monday subitem boards until you search", () => {
    const mixed = [
      ...boards,
      { id: "b-4", name: "Subitems of Approval Requests", folder_id: null, color: null, icon: null },
    ];
    expect(boardsForSidebar(mixed, "").map((board) => board.id)).toEqual(["b-1", "b-2", "b-3"]);
    expect(filterNavTree(folders, mixed, "subitems").unfiled.map((board) => board.id)).toEqual([
      "b-4",
    ]);
  });
});

describe("favoriteBoards", () => {
  it("splits starred boards above the folder tree", () => {
    const starred = [
      { id: "b-1", name: "Member Portal", folder_id: "f-1", color: null, icon: null, isFavorite: true, position: 0 },
      { id: "b-3", name: "Intake", folder_id: null, color: null, icon: null, isFavorite: true, position: 1 },
      { id: "b-2", name: "Landing Page", folder_id: "f-1", color: null, icon: null, isFavorite: false, position: 2 },
    ];
    expect(favoriteBoards(starred).map((board) => board.id)).toEqual(["b-1", "b-3"]);
    expect(groupBoardsForNav(folders, starred).folders[0].boards.map((board) => board.id)).toEqual([
      "b-1",
      "b-2",
    ]);
  });
});

describe("lastBoardStorageKey", () => {
  it("scopes the last board to a workspace", () => {
    expect(lastBoardStorageKey("ws-1")).toBe("orbit-last-board:ws-1");
  });
});

describe("board nav reorder", () => {
  const ordered = [
    { id: "b-3", name: "Intake", folder_id: null, color: null, icon: null, position: 0 },
    { id: "b-1", name: "Member Portal", folder_id: "f-1", color: null, icon: null, position: 0 },
    { id: "b-2", name: "Landing Page", folder_id: "f-1", color: null, icon: null, position: 1 },
    { id: "b-4", name: "Subitems of Intake", folder_id: null, color: null, icon: null, position: 1 },
  ];

  it("merges a new visible order and keeps omitted ids after", () => {
    expect(mergeOrderedIds(["b-3", "b-4"], ["b-4", "b-3"])).toEqual(["b-4", "b-3"]);
    expect(mergeOrderedIds(["b-3", "b-4"], ["b-3"])).toEqual(["b-3", "b-4"]);
  });

  it("reindexes only boards in the same folder", () => {
    const next = applySiblingBoardOrder(ordered, ["b-2", "b-1"], "f-1");
    expect(
      next
        .filter((board) => board.folder_id === "f-1")
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((board) => [board.id, board.position])
    ).toEqual([
      ["b-2", 0],
      ["b-1", 1],
    ]);
    expect(next.find((board) => board.id === "b-3")?.position).toBe(0);
  });

  it("keeps hidden sibling boards after the visible order", () => {
    const next = applySiblingBoardOrder(ordered, ["b-4"], null);
    expect(
      next
        .filter((board) => board.folder_id == null)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
        .map((board) => [board.id, board.position])
    ).toEqual([
      ["b-4", 0],
      ["b-3", 1],
    ]);
  });

  it("moves an id up or down inside a list", () => {
    expect(moveIdInOrder(["b-3", "b-4"], "b-4", -1)).toEqual(["b-4", "b-3"]);
    expect(moveIdInOrder(["b-3", "b-4"], "b-3", -1)).toBeNull();
    expect(moveIdInOrder(["b-3", "b-4"], "b-4", 1)).toBeNull();
  });
});
