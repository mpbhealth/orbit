import { getBoardWithGroups } from "@/lib/db/boards";
import { getBoardItems, getWorkspaceMembers } from "@/lib/db/items";
import { getBoardViews } from "@/lib/db/views";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";

export async function getBoardPageData(workspaceId: string, boardId: string) {
  const [workspace, board, items, members, views] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithGroups(boardId),
    getBoardItems(boardId),
    getWorkspaceMembers(workspaceId),
    getBoardViews(boardId),
  ]);

  return { workspace, board, items, members, views };
}
