"use client";

import { useRouter } from "next/navigation";
import { LayoutDashboard } from "lucide-react";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { WidgetGrid } from "@/components/dashboard/widget-grid";
import { EmptyState } from "@/components/shared/empty-state";
import type { Dashboard, DashboardWidget, Board } from "@/types/database.types";

interface DashboardClientProps {
  dashboard: Dashboard | null;
  widgets: DashboardWidget[];
  boards: Board[];
  workspaceId: string;
  canManage: boolean;
}

export function DashboardClient({
  dashboard,
  widgets,
  boards,
  workspaceId,
  canManage,
}: DashboardClientProps) {
  const router = useRouter();

  const handleRefresh = () => {
    router.refresh();
  };

  if (!dashboard) {
    return (
      <EmptyState
        icon={<LayoutDashboard />}
        title="Dashboard not available"
        description="Unable to load or create the dashboard. Please try again later."
        learnHref="/learn/dashboard.kpis"
      />
    );
  }

  return (
    <LearnSpot id="dashboard.kpis" className="block space-y-6">
    <div className="space-y-6" data-tour="dashboard-page">
      <div>
        <h2 className="text-xl font-semibold">{dashboard.name}</h2>
        <p className="text-muted-foreground text-sm">
          Overview of your workspace activity and metrics
        </p>
      </div>

      <WidgetGrid
        widgets={widgets}
        dashboardId={dashboard.id}
        workspaceId={workspaceId}
        boards={boards}
        canManage={canManage}
        onRefresh={handleRefresh}
      />
    </div>
    </LearnSpot>
  );
}

