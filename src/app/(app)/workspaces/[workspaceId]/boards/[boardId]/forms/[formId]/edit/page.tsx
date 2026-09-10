import { notFound } from "next/navigation";
import { getBoardWithDetails } from "@/lib/db/boards";
import { getForm } from "@/lib/db/forms";
import { getWorkspaceMembers } from "@/lib/db/items";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { FormBuilder } from "@/components/forms/form-builder";
import { canEditItems } from "@/lib/utils/permissions";
import { boardFormEditPath, boardFormsPath, boardPath, workspacePath } from "@/lib/nav";

interface EditFormPageProps {
  params: Promise<{ workspaceId: string; boardId: string; formId: string }>;
}

export default async function EditFormPage(props: EditFormPageProps) {
  const params = await props.params;
  const { workspaceId, boardId, formId } = params;

  const [workspace, board, members, form] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getBoardWithDetails(boardId),
    getWorkspaceMembers(workspaceId),
    getForm(formId),
  ]);

  if (!workspace || !board || !form || form.board_id !== boardId) {
    notFound();
  }

  const canEdit = canEditItems(workspace.role);
  const formsHref = boardFormsPath(workspaceId, boardId);

  if (!canEdit) {
    return (
      <div className="flex flex-col h-full">
        <Header
          breadcrumbs={[
            { label: workspace.name, href: workspacePath(workspaceId, "boards") },
            { label: board.name, href: boardPath(workspaceId, boardId) },
            { label: "Forms", href: formsHref },
            { label: form.name },
          ]}
          workspaceId={workspaceId}
          boardId={boardId}
        />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">
            You don&apos;t have permission to edit forms.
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
          { label: "Forms", href: formsHref },
          { label: form.name, href: boardFormEditPath(workspaceId, boardId, formId) },
        ]}
        workspaceId={workspaceId}
        boardId={boardId}
      />

      <div className="flex-1 p-6 overflow-auto">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-lg font-semibold mb-6">Edit Public Form</h2>
          <FormBuilder
            workspaceId={workspaceId}
            boardId={boardId}
            columns={board.columns}
            groups={board.groups}
            members={members}
            existingForm={form}
          />
        </div>
      </div>
    </div>
  );
}
