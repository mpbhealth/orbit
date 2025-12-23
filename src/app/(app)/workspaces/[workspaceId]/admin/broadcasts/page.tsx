import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getAllBroadcasts } from "@/lib/actions/station";
import { BroadcastsClient } from "./broadcasts-client";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function AdminBroadcastsPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const broadcasts = await getAllBroadcasts(workspaceId);

  return (
    <BroadcastsClient
      workspaceId={workspaceId}
      broadcasts={broadcasts}
    />
  );
}

