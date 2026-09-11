import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getTools, getToolCategories } from "@/lib/actions/orbit-connect";
import { AdminToolsClient } from "./admin-tools-client";
import { PageBackBar } from "@/components/layout/page-back-button";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function AdminToolsPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const [tools, categories] = await Promise.all([
    getTools(workspaceId),
    getToolCategories(workspaceId),
  ]);

  return (
    <div className="flex min-h-screen flex-col">
      <PageBackBar />
      <AdminToolsClient
        workspaceId={workspaceId}
        tools={tools}
        categories={categories}
      />
    </div>
  );
}

