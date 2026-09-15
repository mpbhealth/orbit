import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getActiveBroadcasts } from "@/lib/actions/station";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { canManageWorkspace } from "@/lib/utils/permissions";
import { AnnouncementsClient } from "./announcements-client";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function AnnouncementsPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const workspace = await getWorkspaceWithRole(workspaceId);
  if (!workspace) {
    notFound();
  }

  const broadcasts = await getActiveBroadcasts(workspaceId);

  return (
    <AnnouncementsClient
      workspaceId={workspaceId}
      broadcasts={broadcasts}
      canCreate={canManageWorkspace(workspace.role)}
    />
  );
}

