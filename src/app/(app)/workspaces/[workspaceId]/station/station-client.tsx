"use client";

import { useState, useCallback } from "react";
import { StarshipStation } from "@/components/station/StarshipStation";
import { BroadcastBanner } from "@/components/station/BroadcastBanner";
import { RoleSelector } from "@/components/station/RoleSelector";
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
import { useRouter } from "next/navigation";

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
  const [currentStation, setCurrentStation] = useState(station);
  const [briefingData, setBriefingData] = useState(initialBriefingData);
  const [showRoleSelector, setShowRoleSelector] = useState(
    station.role_template === "custom" && !station.last_briefing_at
  );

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
        <div className="px-4 sm:px-6 lg:px-8 pt-4">
          <BroadcastBanner
            broadcasts={broadcasts}
            onAcknowledge={handleAcknowledgeBroadcast}
          />
        </div>
      )}

      {/* Main Station */}
      <StarshipStation
        station={currentStation}
        briefingData={briefingData}
        galaxies={galaxies}
        onRefreshBriefing={handleRefreshBriefing}
        onUpdateStation={handleUpdateStation}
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
