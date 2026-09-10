import { notFound } from "next/navigation";
import { getBoardWithDetails } from "@/lib/db/boards";
import { getWorkspaceMembers } from "@/lib/db/items";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { FormBuilder } from "@/components/forms/form-builder";
import { canEditItems } from "@/lib/utils/permissions";
import { boardFormsPath, boardPath, workspacePath } from "@/lib/nav";

interface NewFormPageProps {
  params: Promise<{ workspaceId: string; boardId: string }>;
}

export default async function NewFormPage(props: NewFormPageProps) {
  const params = await props.params;
  const { workspaceId, boardId } = params;

  const [workspace, board, members] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithDetails(boardId),
    getWorkspaceMembers(workspaceId),
  ]);

  if (!workspace || !board) {
    notFound();
  }

  const canEdit = canEditItems(workspace.role);

  if (!canEdit) {
    return (
      <div className="flex flex-col h-full">
        <Header
          breadcrumbs={[
            { label: workspace.name, href: workspacePath(workspaceId, "boards") },
            { label: board.name, href: boardPath(workspaceId, boardId) },
            { label: "Forms", href: boardFormsPath(workspaceId, boardId) },
            { label: "New" },
          ]}
          workspaceId={workspaceId}
          boardId={boardId}
        />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">
            You don&apos;t have permission to create forms.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: workspacePath(workspaceId, "boards") },
          { label: board.name, href: boardPath(workspaceId, boardId) },
          { label: "Forms", href: boardFormsPath(workspaceId, boardId) },
          { label: "New Form" },
        ]}
        workspaceId={workspaceId}
        boardId={boardId}
      />

      <div className="flex-1 p-6 overflow-auto">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-lg font-semibold mb-6">Create Public Form</h2>
          <FormBuilder
            workspaceId={workspaceId}
            boardId={boardId}
            columns={board.columns}
            groups={board.groups}
            members={members}
          />
        </div>
      </div>
    </div>
  );
}

