import { ComingSoon } from "@/components/shared/coming-soon";
import { Header } from "@/components/layout/header";

interface AutomationsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function AutomationsPage({ params }: AutomationsPageProps) {
  const { workspaceId } = await params;

  return (
    <div className="flex flex-col h-full">
      <Header title="Automations" />
      <div className="flex-1 p-6 flex items-center justify-center">
        <ComingSoon
          title="Workflow Automations"
          description="Create powerful automation rules like 'When status changes to Done, notify the team' or 'When due date is approaching, send a reminder'. Build your own workflow engine."
        />
      </div>
    </div>
  );
}

