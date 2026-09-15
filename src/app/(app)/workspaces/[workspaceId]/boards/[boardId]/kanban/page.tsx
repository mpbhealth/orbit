import { notFound } from "next/navigation";
import { BoardChrome } from "@/components/boards/board-chrome";
import { KanbanSurface } from "@/components/boards/board-surfaces";
import { getBoardPageData } from "@/lib/db/board-page";

interface KanbanPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function KanbanPage(props: KanbanPageProps) {
  const params = await props.params;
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
      boardColor={board.color}
      boardIcon={board.icon}
      display="kanban"
      extraCrumb="Kanban"
      columns={board.columns}
      items={items}
      views={views}
      members={members}
      groups={board.groups}
      workspaceRole={workspace.role}
      showColumns={false}
    >
      <KanbanSurface board={board} members={members} workspaceRole={workspace.role} />
    </BoardChrome>
  );
}
