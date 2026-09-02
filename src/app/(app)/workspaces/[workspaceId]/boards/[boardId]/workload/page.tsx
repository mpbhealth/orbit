import { notFound } from "next/navigation";
import { BoardChrome } from "@/components/boards/board-chrome";
import { WorkloadSurface } from "@/components/boards/board-surfaces";
import { getBoardPageData } from "@/lib/db/board-page";

interface WorkloadPageProps {
  params: { workspaceId: string; boardId: string };
}

export default async function WorkloadPage({ params }: WorkloadPageProps) {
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
      display="workload"
      extraCrumb="Workload"
      columns={board.columns}
      items={items}
      views={views}
      members={members}
      showColumns={false}
    >
      <WorkloadSurface members={members} />
    </BoardChrome>
  );
}
