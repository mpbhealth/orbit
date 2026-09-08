"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StarshipStation } from "@/components/station/StarshipStation";
import { BroadcastBanner } from "@/components/station/BroadcastBanner";
import { RoleSelector } from "@/components/station/RoleSelector";
import { useHelp } from "@/providers/help-provider";
import { 
  UserStation, 
  QuicklinkGalaxy, 
  MissionBriefingData,
  Broadcast,
  StationRole,
  Quicklink,
} from "@/types/station.types";
import { 
  generateMissionBriefing, 
  applyRoleTemplate,
  acknowledgeBroadcast,
  trackQuicklinkClick,
  updateStation,
} from "@/lib/actions/station";

interface StationClientProps {
  station: UserStation;
  galaxies: QuicklinkGalaxy[];
  briefingData: MissionBriefingData | null;
  broadcasts: Broadcast[];
  workspaceId: string;
}

export function StationClient({
  station,
  galaxies,
  briefingData: initialBriefingData,
  broadcasts,
  workspaceId,
}: StationClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const help = useHelp();
  const [currentStation, setCurrentStation] = useState(station);
  const [briefingData, setBriefingData] = useState(initialBriefingData);
  const [showRoleSelector, setShowRoleSelector] = useState(
    searchParams.get("changeRole") === "1"
  );

  useEffect(() => {
    if (searchParams.get("changeRole") === "1") {
      setShowRoleSelector(true);
    }
  }, [searchParams]);

  const welcomeStarted = useRef(false);
  const startTour = help.startTour;
  const onboardingDone = Boolean(help.state.onboarding_completed_at);
  const welcomeTourDone = help.isTourComplete("welcome.station-dock");
  useEffect(() => {
    if (welcomeStarted.current) return;
    if (onboardingDone && !welcomeTourDone && !searchParams.get("tour")) {
      welcomeStarted.current = true;
      startTour("welcome.station-dock");
    }
  }, [onboardingDone, searchParams, startTour, welcomeTourDone]);

  const handleRefreshBriefing = useCallback(async () => {
    const newBriefing = await generateMissionBriefing(workspaceId, station.id);
    if (newBriefing) {
      setBriefingData(newBriefing);
    }
  }, [workspaceId, station.id]);

  const handleSelectRole = useCallback(async (role: StationRole) => {
    const result = await applyRoleTemplate(station.id, role);
    if (result.success) {
      // Refresh the page to get updated station data
      router.refresh();
    }
  }, [station.id, router]);

  const handleAcknowledgeBroadcast = useCallback(async (broadcastId: string) => {
    await acknowledgeBroadcast(broadcastId);
  }, []);

  const handleLinkClick = useCallback(async (link: Quicklink) => {
    await trackQuicklinkClick(link.id);
  }, []);

  const handleUpdateStation = useCallback(async (updates: Partial<UserStation>) => {
    const result = await updateStation(station.id, updates);
    if (result.success) {
      setCurrentStation(prev => ({ ...prev, ...updates }));
    }
  }, [station.id]);

  return (
    <div className="min-h-full">
      {/* Broadcasts Banner */}
      {broadcasts.length > 0 && (
        <div className="px-6 pt-4">
          <BroadcastBanner
            broadcasts={broadcasts}
            onAcknowledge={handleAcknowledgeBroadcast}
          />
        </div>
      )}

      {/* Main Station */}
      <StarshipStation
        station={currentStation}
        workspaceId={workspaceId}
        briefingData={briefingData}
        galaxies={galaxies}
        onRefreshBriefing={handleRefreshBriefing}
        onUpdateStation={handleUpdateStation}
        onOpenSettings={() => setShowRoleSelector(true)}
      />

      {/* Role Selector Dialog */}
      <RoleSelector
        open={showRoleSelector}
        onOpenChange={setShowRoleSelector}
        currentRole={currentStation.role_template}
        onSelectRole={handleSelectRole}
      />
    </div>
  );
}
