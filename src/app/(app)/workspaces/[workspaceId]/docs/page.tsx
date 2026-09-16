import { notFound, redirect } from "next/navigation";
import { Header } from "@/components/layout/header";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { listWorkDocs } from "@/lib/db/docs";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { APP, workspacePath } from "@/lib/nav";
import { DocsListClient } from "./docs-list-client";

interface DocsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function DocsPage({ params }: DocsPageProps) {
  const { workspaceId } = await params;
  const workspace = await getWorkspaceWithRole(workspaceId);
  if (!workspace) notFound();
  if (workspace.isGuest) {
    redirect(workspacePath(workspaceId, "boards"));
  }

  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    redirect(APP.home);
  }

  const docs = await listWorkDocs(workspaceId);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: workspacePath(workspaceId, "boards") },
          { label: "Docs" },
        ]}
        className="hidden lg:flex"
      />
      <div className="flex-1 overflow-auto p-6" data-tour="docs-page">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Docs</h1>
          <p className="text-muted-foreground">
            Shared workspace notes. Saves use last-write-wins with a version check.
          </p>
        </div>
        <DocsListClient workspaceId={workspaceId} docs={docs} />
      </div>
    </div>
  );
}
