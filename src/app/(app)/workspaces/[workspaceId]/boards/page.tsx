import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getWorkspaceBoards } from "@/lib/db/boards";
import { getWorkspaceFolders } from "@/lib/db/folders";
import { Header } from "@/components/layout/header";
import { BoardsEmptyState } from "@/components/boards/boards-empty-state";
import { BoardCard } from "@/components/boards/board-card";
import { CreateBoardDialog } from "@/components/boards/create-board-dialog";
import { CreateFolderDialog } from "@/components/boards/create-folder-dialog";
import { FolderSection } from "@/components/boards/folder-section";
import { canCreateBoards, canEditBoardSettings } from "@/lib/utils/permissions";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";

interface BoardsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function BoardsPage({ params }: BoardsPageProps) {
  const { workspaceId } = await params;

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [boards, folders] = await Promise.all([
    getWorkspaceBoards(workspaceId),
    getWorkspaceFolders(workspaceId),
  ]);
  const canCreate = canCreateBoards(workspace.role);
  const canManageFolders = canCreate;

  const unfiled = boards.filter((board) => !board.folder_id);
  const grouped = folders.map((folder) => ({
    folder,
    boards: boards.filter((board) => board.folder_id === folder.id),
  }));

  return (
    <div className="flex flex-col h-full">
      {boards.length > 0 && <ChecklistOnVisit itemId="board" />}
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Boards" },
        ]}
        className="hidden lg:flex"
      />

      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Boards</h1>
            <p className="text-muted-foreground">
              {boards.length} {boards.length === 1 ? "board" : "boards"} in this workspace
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canCreate && <CreateBoardDialog workspaceId={workspaceId} folders={folders} />}
            {canCreate && <CreateFolderDialog workspaceId={workspaceId} />}
            {canCreate && (
              <Link
                href={`/workspaces/${workspaceId}/import`}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                Import
              </Link>
            )}
            {!workspace.isGuest && (
              <Link
                href={`/workspaces/${workspaceId}/recycle-bin`}
                className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline"
              >
                Recycle bin
              </Link>
            )}
          </div>
        </div>

        {boards.length === 0 && folders.length === 0 ? (
          <BoardsEmptyState canCreate={canCreate} workspaceId={workspaceId} folders={folders} />
        ) : folders.length === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {boards.map((board) => (
              <BoardCard
                key={board.id}
                board={board}
                workspaceId={workspaceId}
                folders={folders}
                canManage={canEditBoardSettings(workspace.role, board.created_by, user?.id)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {grouped.map(({ folder, boards: folderBoards }) => (
              <FolderSection
                key={folder.id}
                folder={folder}
                count={folderBoards.length}
                canManage={canManageFolders}
              >
                {folderBoards.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No boards in this folder.</p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {folderBoards.map((board) => (
                      <BoardCard
                        key={board.id}
                        board={board}
                        workspaceId={workspaceId}
                        folders={folders}
                        canManage={canEditBoardSettings(workspace.role, board.created_by, user?.id)}
                      />
                    ))}
                  </div>
                )}
              </FolderSection>
            ))}
            <section className="space-y-3">
              <h2 className="font-semibold">Unfiled</h2>
              {unfiled.length === 0 ? (
                <p className="text-sm text-muted-foreground">No unfiled boards.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {unfiled.map((board) => (
                    <BoardCard
                      key={board.id}
                      board={board}
                      workspaceId={workspaceId}
                      folders={folders}
                      canManage={canEditBoardSettings(workspace.role, board.created_by, user?.id)}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
