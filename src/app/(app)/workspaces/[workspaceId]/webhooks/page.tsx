import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getWorkspaceWebhooks } from "@/lib/db/webhooks";
import { Header } from "@/components/layout/header";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { WebhookManager } from "@/components/webhooks/webhook-manager";
import { canManageWorkspace } from "@/lib/utils/permissions";

interface WebhooksPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function WebhooksPage(props: WebhooksPageProps) {
  const params = await props.params;
  const { workspaceId } = params;

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const canManage = canManageWorkspace(workspace.role);

  if (!canManage) {
    return (
      <div className="flex flex-col h-full">
        <Header
          breadcrumbs={[
            { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
            { label: "Webhooks" },
          ]}
        />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">
            You don&apos;t have permission to manage webhooks.
          </p>
        </div>
      </div>
    );
  }

  const webhooks = await getWorkspaceWebhooks(workspaceId);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Webhooks" },
        ]}
      />

      <LearnSpot id="admin.webhooks" className="block flex-1">
      <div className="flex-1 p-6" data-tour="webhooks-page">
        <WebhookManager
          workspaceId={workspaceId}
          webhooks={webhooks}
          canManage={canManage}
        />
      </div>
      </LearnSpot>
    </div>
  );
}

