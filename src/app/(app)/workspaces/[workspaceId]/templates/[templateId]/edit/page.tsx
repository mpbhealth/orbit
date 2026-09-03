import { notFound } from "next/navigation";
import { getTemplate } from "@/lib/db/templates";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { TemplateEditor } from "@/components/templates/template-editor";
import { canManageWorkspace } from "@/lib/utils/permissions";
import { workspacePath } from "@/lib/nav";

interface EditTemplatePageProps {
  params: Promise<{ workspaceId: string; templateId: string }>;
}

export default async function EditTemplatePage(props: EditTemplatePageProps) {
  const params = await props.params;
  const { workspaceId, templateId } = params;

  const [workspace, template] = await Promise.all([
    getWorkspaceWithRole(workspaceId),
    getTemplate(templateId),
  ]);

  if (!workspace || !template || template.workspace_id !== workspaceId) {
    notFound();
  }

  const templatesHref = workspacePath(workspaceId, "templates");

  if (!canManageWorkspace(workspace.role)) {
    return (
      <div className="flex h-full flex-col">
        <Header
          breadcrumbs={[
            { label: workspace.name, href: workspacePath(workspaceId, "boards") },
            { label: "Templates", href: templatesHref },
            { label: template.name },
          ]}
        />
        <div className="flex flex-1 items-center justify-center">
          <p className="text-muted-foreground">
            You don&apos;t have permission to edit templates.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: workspacePath(workspaceId, "boards") },
          { label: "Templates", href: templatesHref },
          { label: template.name },
        ]}
      />
      <div className="flex-1 overflow-auto p-6">
        <TemplateEditor workspaceId={workspaceId} template={template} />
      </div>
    </div>
  );
}
