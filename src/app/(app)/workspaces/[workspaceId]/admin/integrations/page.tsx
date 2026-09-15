import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getIntegrations } from "@/lib/actions/orbit-connect";
import { AdminIntegrationsClient } from "./admin-integrations-client";
import { PageBackBar } from "@/components/layout/page-back-button";
import { LearnSpot } from "@/components/learn/LearnSpot";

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
    <LearnSpot id="admin.integrations" className="flex min-h-screen flex-col">
    <div className="flex min-h-screen flex-col" data-tour="admin-integrations-page">
      <PageBackBar />
      <AdminIntegrationsClient
        workspaceId={workspaceId}
        integrations={integrations}
      />
    </div>
    </LearnSpot>
  );
}

