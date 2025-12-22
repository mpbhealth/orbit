import { notFound } from "next/navigation";
import { getBoardWithGroups } from "@/lib/db/boards";
import { getBoardItems, getWorkspaceMembers } from "@/lib/db/items";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { KanbanBoard } from "@/components/kanban/kanban-board";

interface KanbanPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function KanbanPage({ params }: KanbanPageProps) {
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

  // Find the status column
  const statusColumn = board.columns.find((col) => col.type === "status");

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Boards", href: `/workspaces/${workspaceId}/boards` },
          { label: board.name, href: `/workspaces/${workspaceId}/boards/${boardId}` },
          { label: "Kanban" },
        ]}
        boardId={boardId}
        workspaceId={workspaceId}
      />

      <div className="flex-1 overflow-hidden p-6">
        {statusColumn ? (
          <KanbanBoard
            board={board}
            items={items}
            members={members}
            statusColumn={statusColumn}
            workspaceRole={workspace.role}
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <h2 className="text-lg font-semibold mb-2">No Status Column</h2>
              <p className="text-muted-foreground">
                Add a status column to your board to use the Kanban view.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

