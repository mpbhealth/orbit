import { Suspense } from "react";
import { getUser, createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { MessagesContent } from "./MessagesContent";
import { Loader2 } from "lucide-react";
import { PageBackBar } from "@/components/layout/page-back-button";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ channel?: string }>;
}

export const metadata = {
  title: "Messages | ARYX Orbit",
  description: "Team communication and channels",
};

async function getMessagesData(workspaceId: string, userId: string) {
  const supabase = await createClient();

  // Get all accessible channels
  const { data: channels, error: channelsError } = await supabase
    .from("workspace_channels")
    .select(`
      id,
      name,
      description,
      type,
      board_id,
      is_archived,
      created_at,
      channel_memberships!inner (
        user_id,
        role,
        last_read_at
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("is_archived", false)
    .order("name");

  // Get workspace members for DMs
  const { data: members } = await supabase
    .from("workspace_memberships")
    .select(`
      user_id,
      role,
      profile:profiles (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  // Get online users (active in last 5 minutes)
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const { data: onlineUsers } = await supabase
    .from("user_presence")
    .select("user_id, status")
    .eq("workspace_id", workspaceId)
    .gte("last_seen_at", fiveMinutesAgo);

  // Transform data to match expected types
  const transformedMembers = (members || []).map((m: any) => ({
    ...m,
    profile: Array.isArray(m.profile) ? m.profile[0] : m.profile,
  }));

  return {
    channels: channels || [],
    members: transformedMembers,
    onlineUsers: onlineUsers || [],
  };
}

export default async function MessagesPage(props: PageProps) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const { workspaceId } = params;
  const data = await getMessagesData(workspaceId, user.id);

  return (
    <div className="flex h-full flex-col" data-tour="messages-page">
      <PageBackBar />
      <div className="flex min-h-0 flex-1">
        <Suspense
          fallback={
            <div className="flex items-center justify-center h-full w-full">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          }
        >
          <MessagesContent
            workspaceId={workspaceId}
            userId={user.id}
            initialData={data}
            initialChannelId={searchParams.channel}
          />
        </Suspense>
      </div>
    </div>
  );
}

