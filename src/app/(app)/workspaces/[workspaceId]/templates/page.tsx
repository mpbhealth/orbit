import { ComingSoon } from "@/components/shared/coming-soon";
import { Header } from "@/components/layout/header";

interface TemplatesPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function TemplatesPage({ params }: TemplatesPageProps) {
  const { workspaceId } = await params;

  return (
    <div className="flex flex-col h-full">
      <Header title="Templates" />
      <div className="flex-1 p-6 flex items-center justify-center">
        <ComingSoon
          title="Board Templates"
          description="Save your best board setups as templates. Create boards from templates with pre-configured groups, columns, and even starter items. Share templates across your workspace."
        />
      </div>
    </div>
  );
}

