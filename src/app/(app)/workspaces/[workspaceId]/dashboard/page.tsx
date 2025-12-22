import { ComingSoon } from "@/components/shared/coming-soon";
import { Header } from "@/components/layout/header";

interface DashboardPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { workspaceId } = await params;

  return (
    <div className="flex flex-col h-full">
      <Header title="Dashboard" />
      <div className="flex-1 p-6 flex items-center justify-center">
        <ComingSoon
          title="Workspace Dashboard"
          description="Get a bird's eye view of your workspace with KPI widgets, task summaries by status, overdue items, and team workload visualization."
        />
      </div>
    </div>
  );
}

