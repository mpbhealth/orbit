import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { hasStation, getRoleTemplates, createStationFromTemplate } from "@/lib/actions/station";
import { OnboardingClient } from "./onboarding-client";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function OnboardingPage({ params }: PageProps) {
  const { workspaceId } = await params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  // Check if user already has a station
  const hasExistingStation = await hasStation(workspaceId);
  if (hasExistingStation) {
    redirect(`/workspaces/${workspaceId}/station`);
  }

  // Get available role templates
  const templates = await getRoleTemplates();

  return (
    <OnboardingClient 
      workspaceId={workspaceId} 
      templates={templates}
      userId={user.id}
    />
  );
}


