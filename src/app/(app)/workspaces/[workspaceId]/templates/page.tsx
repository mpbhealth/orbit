import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getWorkspaceTemplates } from "@/lib/db/templates";
import { Header } from "@/components/layout/header";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { TemplateGalleryClient } from "./template-gallery-client";
import { canManageWorkspace } from "@/lib/utils/permissions";
import { requireUser } from "@/lib/auth/tenant";
import { ensureSoftwareDevelopmentTemplate } from "@/lib/support/ensure-template";

interface TemplatesPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function TemplatesPage(props: TemplatesPageProps) {
  const params = await props.params;
  const { workspaceId } = params;

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const auth = await requireUser();
  if (auth.ok) {
    await ensureSoftwareDevelopmentTemplate(workspaceId, auth.user.id);
  }

  const templates = await getWorkspaceTemplates(workspaceId);
  const canManage = canManageWorkspace(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Templates" },
        ]}
      />

      <LearnSpot id="templates.gallery" className="block flex-1">
      <div className="flex-1 p-6" data-tour="templates-page">
        <TemplateGalleryClient
          initialTemplates={templates}
          workspaceId={workspaceId}
          canManage={canManage}
        />
      </div>
      </LearnSpot>
    </div>
  );
}
