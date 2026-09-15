import { notFound } from "next/navigation";
import { BoardChrome } from "@/components/boards/board-chrome";
import { ChartSurface } from "@/components/boards/board-surfaces";
import { getBoardPageData } from "@/lib/db/board-page";

interface ChartPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function ChartPage(props: ChartPageProps) {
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
      display="chart"
      extraCrumb="Chart"
      columns={board.columns}
      items={items}
      views={views}
      members={members}
      groups={board.groups}
      workspaceRole={workspace.role}
      showColumns={false}
    >
      <ChartSurface members={members} />
    </BoardChrome>
  );
}
