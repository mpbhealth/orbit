import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getGalaxiesWithLinks } from "@/lib/actions/quicklinks";
import { QuicklinksClient } from "./quicklinks-client";
import { PageBackBar } from "@/components/layout/page-back-button";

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
    <div className="flex min-h-screen flex-col">
      <PageBackBar />
      <QuicklinksClient
        workspaceId={workspaceId}
        initialGalaxies={galaxiesWithLinks}
        userId={user.id}
      />
    </div>
  );
}
