import { notFound, redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { 
  getStation, 
  getUserGalaxies, 
  generateMissionBriefing,
  getActiveBroadcasts,
} from "@/lib/actions/station";
import { Suspense } from "react";
import { StationClient } from "./station-client";

interface StationPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function StationPage({ params }: StationPageProps) {
  const { workspaceId } = await params;
  const user = await getUser();
  
  if (!user) {
    notFound();
  }

  const station = await getStation(workspaceId);
  
  if (!station) {
    redirect(`/workspaces/${workspaceId}/onboarding`);
  }

  // Fetch data in parallel
  const [galaxies, briefingData, broadcasts] = await Promise.all([
    getUserGalaxies(workspaceId),
    generateMissionBriefing(workspaceId, station.id),
    getActiveBroadcasts(workspaceId),
  ]);

  return (
    <Suspense fallback={null}>
      <StationClient
        station={station}
        galaxies={galaxies}
        briefingData={briefingData}
        broadcasts={broadcasts}
        workspaceId={workspaceId}
      />
    </Suspense>
  );
}
