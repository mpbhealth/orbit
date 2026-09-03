import { notFound } from "next/navigation";
import { getHelpAnalytics } from "@/lib/actions/help";
import { getWorkspaceWithRole, getWorkspaceMemberships } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { SettingsClient } from "./settings-client";
import { canManageWorkspace } from "@/lib/utils/permissions";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";

interface SettingsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function SettingsPage(props: SettingsPageProps) {
  const params = await props.params;
  const { workspaceId } = params;

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const memberships = await getWorkspaceMemberships(workspaceId);
  const canManage = canManageWorkspace(workspace.role);
  const analytics = canManage ? await getHelpAnalytics(workspaceId) : null;

  return (
    <div className="flex flex-col h-full">
      <ChecklistOnVisit itemId="invite" />
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Settings" },
        ]}
      />

      <div className="flex-1 p-6 overflow-auto">
        <SettingsClient
          workspace={workspace}
          memberships={memberships}
          canManage={canManage}
          analytics={analytics}
        />
      </div>
    </div>
  );
}
