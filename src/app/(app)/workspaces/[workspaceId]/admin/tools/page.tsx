import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getTools, getToolCategories } from "@/lib/actions/orbit-connect";
import { AdminToolsClient } from "./admin-tools-client";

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
    <AdminToolsClient
      workspaceId={workspaceId}
      tools={tools}
      categories={categories}
    />
  );
}

