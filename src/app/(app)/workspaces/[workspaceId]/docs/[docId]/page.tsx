import { notFound } from "next/navigation";
import { Header } from "@/components/layout/header";
import { getWorkDoc } from "@/lib/db/docs";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { workDocPath, workspaceDocsPath, workspacePath } from "@/lib/nav";
import { DocEditorClient } from "./doc-editor-client";

interface DocPageProps {
  params: Promise<{ workspaceId: string; docId: string }>;
}

export default async function DocPage({ params }: DocPageProps) {
  const { workspaceId, docId } = await params;
  const workspace = await getWorkspaceWithRole(workspaceId);
  if (!workspace) notFound();

  const doc = await getWorkDoc(docId);
  if (!doc || doc.workspace_id !== workspaceId) notFound();

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: workspacePath(workspaceId, "boards") },
          ...(workspace.isGuest
            ? []
            : [{ label: "Docs", href: workspaceDocsPath(workspaceId) }]),
          { label: doc.title || "Untitled", href: workDocPath(workspaceId, doc.id) },
        ]}
      />
      <div className="flex-1 overflow-auto p-6">
        <DocEditorClient doc={doc} canEdit={!workspace.isGuest} />
      </div>
    </div>
  );
}
