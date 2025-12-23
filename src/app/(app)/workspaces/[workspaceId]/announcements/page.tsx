import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getActiveBroadcasts } from "@/lib/actions/station";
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

  const broadcasts = await getActiveBroadcasts(workspaceId);

  return (
    <AnnouncementsClient
      workspaceId={workspaceId}
      broadcasts={broadcasts}
    />
  );
}

