import { describe, expect, it } from "vitest";
import { favoriteBoards, sortNavBoards, type NavBoard } from "@/lib/nav/workspace-tree";

const boards: NavBoard[] = [
  { id: "b-2", name: "Beta", folder_id: null, color: null, icon: null, isFavorite: true, position: 2 },
  { id: "b-1", name: "Alpha", folder_id: "f-1", color: "#10b981", icon: "rocket", isFavorite: true, position: 1 },
  { id: "b-3", name: "Gamma", folder_id: null, color: null, icon: null, isFavorite: false, position: 0 },
];

describe("favoriteBoards", () => {
  it("keeps only starred boards and sorts by position then name", () => {
    expect(favoriteBoards(boards).map((board) => board.id)).toEqual(["b-1", "b-2"]);
  });

  it("shapes nav boards with favorite and position fields", () => {
    const [first] = favoriteBoards(boards);
    expect(first).toMatchObject({
      id: "b-1",
      isFavorite: true,
      position: 1,
      icon: "rocket",
    });
  });
});

describe("sortNavBoards", () => {
  it("orders by position before name", () => {
    expect(sortNavBoards(boards).map((board) => board.id)).toEqual(["b-3", "b-1", "b-2"]);
  });
});
