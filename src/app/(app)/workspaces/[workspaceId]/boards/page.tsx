import { notFound } from "next/navigation";
import { Plus, LayoutGrid } from "lucide-react";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getWorkspaceBoards } from "@/lib/db/boards";
import { Header } from "@/components/layout/header";
import { EmptyState } from "@/components/shared/empty-state";
import { BoardCard } from "@/components/boards/board-card";
import { CreateBoardDialog } from "@/components/boards/create-board-dialog";
import { canCreateBoards } from "@/lib/utils/permissions";

interface BoardsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function BoardsPage({ params }: BoardsPageProps) {
  const { workspaceId } = await params;
  
  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const boards = await getWorkspaceBoards(workspaceId);
  const canCreate = canCreateBoards(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Boards" },
        ]}
      />

      <div className="flex-1 p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Boards</h1>
            <p className="text-muted-foreground">
              {boards.length} {boards.length === 1 ? "board" : "boards"} in this workspace
            </p>
          </div>
          {canCreate && <CreateBoardDialog workspaceId={workspaceId} />}
        </div>

        {boards.length === 0 ? (
          <EmptyState
            icon={LayoutGrid}
            title="No boards yet"
            description="Create your first board to start organizing your projects and tasks."
            action={
              canCreate
                ? {
                    label: "Create Board",
                    onClick: () => {},
                  }
                : undefined
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {boards.map((board) => (
              <BoardCard
                key={board.id}
                board={board}
                workspaceId={workspaceId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

