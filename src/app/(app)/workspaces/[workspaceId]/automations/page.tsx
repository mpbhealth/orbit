import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getWorkspaceAutomations } from "@/lib/db/automations";
import { getWorkspaceBoards } from "@/lib/db/boards";
import { getWorkspaceMembers } from "@/lib/db/items";
import { Header } from "@/components/layout/header";
import { AutomationsClient } from "./automations-client";
import { canManageWorkspace } from "@/lib/utils/permissions";

interface AutomationsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function AutomationsPage({ params }: AutomationsPageProps) {
  const { workspaceId } = await params;

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const [automations, boards, members] = await Promise.all([
    getWorkspaceAutomations(workspaceId),
    getWorkspaceBoards(workspaceId),
    getWorkspaceMembers(workspaceId),
  ]);

  const canManage = canManageWorkspace(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Automations" },
        ]}
      />

      <div className="flex-1 p-6">
        <AutomationsClient
          automations={automations}
          boards={boards}
          members={members}
          workspaceId={workspaceId}
          canManage={canManage}
        />
      </div>
    </div>
  );
}
