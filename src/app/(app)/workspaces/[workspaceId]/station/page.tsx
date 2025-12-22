import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { 
  getOrCreateStation, 
  getUserGalaxies, 
  generateMissionBriefing,
  getActiveBroadcasts,
} from "@/lib/actions/station";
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

  // Get or create the user's station
  const station = await getOrCreateStation(workspaceId);
  
  if (!station) {
    notFound();
  }

  // Fetch data in parallel
  const [galaxies, briefingData, broadcasts] = await Promise.all([
    getUserGalaxies(workspaceId),
    generateMissionBriefing(workspaceId, station.id),
    getActiveBroadcasts(workspaceId),
  ]);

  return (
    <StationClient
      station={station}
      galaxies={galaxies}
      briefingData={briefingData}
      broadcasts={broadcasts}
      workspaceId={workspaceId}
    />
  );
}
