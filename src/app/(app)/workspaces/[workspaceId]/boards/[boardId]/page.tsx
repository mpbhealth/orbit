import { notFound } from "next/navigation";
import { getBoardWithGroups } from "@/lib/db/boards";
import { getBoardItems, getWorkspaceMembers } from "@/lib/db/items";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { BoardDataTable } from "@/components/table-view/board-data-table";

interface BoardPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function BoardPage({ params }: BoardPageProps) {
  const { workspaceId, boardId } = await params;

  const [workspace, board, items, members] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithGroups(boardId),
    getBoardItems(boardId),
    getWorkspaceMembers(workspaceId),
  ]);

  if (!workspace || !board) {
    notFound();
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Boards", href: `/workspaces/${workspaceId}/boards` },
          { label: board.name },
        ]}
        boardId={boardId}
        workspaceId={workspaceId}
      />

      <div className="flex-1 overflow-hidden">
        <BoardDataTable
          board={board}
          items={items}
          members={members}
          workspaceRole={workspace.role}
        />
      </div>
    </div>
  );
}

