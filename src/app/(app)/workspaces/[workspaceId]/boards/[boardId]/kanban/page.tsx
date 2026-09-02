import { notFound } from "next/navigation";
import { BoardChrome } from "@/components/boards/board-chrome";
import { KanbanSurface } from "@/components/boards/board-surfaces";
import { getBoardPageData } from "@/lib/db/board-page";

interface KanbanPageProps {
  params: { workspaceId: string; boardId: string };
}

export default async function KanbanPage({ params }: KanbanPageProps) {
  const { workspaceId, boardId } = params;
  const { workspace, board, items, members, views } = await getBoardPageData(
    workspaceId,
    boardId
  );

  if (!workspace || !board) {
    notFound();
  }

  return (
    <BoardChrome
      workspaceId={workspaceId}
      boardId={boardId}
      workspaceName={workspace.name}
      boardName={board.name}
      display="kanban"
      extraCrumb="Kanban"
      columns={board.columns}
      items={items}
      views={views}
      members={members}
      showColumns={false}
    >
      <KanbanSurface board={board} members={members} workspaceRole={workspace.role} />
    </BoardChrome>
  );
}
