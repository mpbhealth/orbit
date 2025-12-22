import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getGalaxiesWithLinks } from "@/lib/actions/quicklinks";
import { QuicklinksClient } from "./quicklinks-client";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function QuicklinksPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const galaxiesWithLinks = await getGalaxiesWithLinks(workspaceId);

  return (
    <QuicklinksClient
      workspaceId={workspaceId}
      initialGalaxies={galaxiesWithLinks}
      userId={user.id}
    />
  );
}
