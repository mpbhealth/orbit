import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getIntegrations } from "@/lib/actions/orbit-connect";
import { AdminIntegrationsClient } from "./admin-integrations-client";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function AdminIntegrationsPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const integrations = await getIntegrations(workspaceId);

  return (
    <AdminIntegrationsClient
      workspaceId={workspaceId}
      integrations={integrations}
    />
  );
}

