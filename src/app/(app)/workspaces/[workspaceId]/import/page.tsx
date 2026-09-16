import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { MondayImportWizard } from "@/components/import/monday-import-wizard";
import { canManageWorkspace } from "@/lib/utils/permissions";

interface ImportPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function ImportPage({ params }: ImportPageProps) {
  const { workspaceId } = await params;
  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Import" },
        ]}
        className="hidden lg:flex"
      />
      <div className="flex-1 p-6 overflow-auto">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Import from Monday</h1>
          <p className="text-muted-foreground">
            Every Monday field lands in a live Orbit receiver — table, drawer, or engine.
          </p>
        </div>
        <MondayImportWizard
          workspaceId={workspaceId}
          canCommit={canManageWorkspace(workspace.role)}
        />
      </div>
    </div>
  );
}
