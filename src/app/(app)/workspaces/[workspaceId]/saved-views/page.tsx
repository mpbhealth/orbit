import { ComingSoon } from "@/components/shared/coming-soon";
import { Header } from "@/components/layout/header";

interface SavedViewsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function SavedViewsPage({ params }: SavedViewsPageProps) {
  const { workspaceId } = await params;

  return (
    <div className="flex flex-col h-full">
      <Header title="Saved Views" />
      <div className="flex-1 p-6 flex items-center justify-center">
        <ComingSoon
          title="Saved Views & Filters"
          description="Create and save custom views with filters, sorts, and column visibility. Quick-switch between 'My Tasks', 'Due This Week', 'High Priority' and more."
        />
      </div>
    </div>
  );
}

