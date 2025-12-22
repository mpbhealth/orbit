import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { getWorkspaceBoards } from "@/lib/db/boards";
import { getDefaultDashboard, getDashboardWidgets, createDefaultDashboard } from "@/lib/db/dashboards";
import { Header } from "@/components/layout/header";
import { DashboardClient } from "./dashboard-client";
import { canManageWorkspace } from "@/lib/utils/permissions";

interface DashboardPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { workspaceId } = await params;

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  // Get or create default dashboard
  let dashboard = await getDefaultDashboard(workspaceId);

  if (!dashboard) {
    // Create default dashboard
    const result = await createDefaultDashboard(workspaceId);
    if (result.success && result.dashboardId) {
      dashboard = await getDefaultDashboard(workspaceId);
    }
  }

  const [widgets, boards] = await Promise.all([
    dashboard ? getDashboardWidgets(dashboard.id) : Promise.resolve([]),
    getWorkspaceBoards(workspaceId),
  ]);

  const canManage = canManageWorkspace(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Dashboard" },
        ]}
      />

      <div className="flex-1 p-6">
        <DashboardClient
          dashboard={dashboard}
          widgets={widgets}
          boards={boards}
          workspaceId={workspaceId}
          canManage={canManage}
        />
      </div>
    </div>
  );
}
