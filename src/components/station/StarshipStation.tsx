"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Rocket, 
  Sparkles, 
  Settings,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { MissionBriefing } from "./MissionBriefing";
import { LiveConsoleStrip } from "./LiveConsoleStrip";
import { GalaxyQuicklinks } from "./GalaxyQuicklinks";
import { StationZoneHeader } from "./StationZoneHeader";
import { QueueWidget } from "./widgets/QueueWidget";
import { TeamWorkloadWidget } from "./widgets/TeamWorkloadWidget";
import { IntegrationSignalsWidget } from "./widgets/IntegrationSignalsWidget";
import { 
  UserStation, 
  MissionBriefingData, 
  QuicklinkGalaxy,
  StationZone,
  MissionMode,
} from "@/types/station.types";
import { MissionModeSelector } from "./MissionModeSelector";
import { FeatureTip } from "@/components/learn/FeatureTip";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { GettingStartedCard } from "@/components/learn/GettingStartedCard";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface StarshipStationProps {
  station: UserStation;
  workspaceId: string;
  briefingData: MissionBriefingData | null;
  galaxies: QuicklinkGalaxy[];
  onRefreshBriefing?: () => void;
  onUpdateStation?: (updates: Partial<UserStation>) => void;
  onMissionModeChange?: (mode: MissionMode) => void;
  onOpenSettings?: () => void;
}

export function StarshipStation({
  station,
  workspaceId,
  briefingData,
  galaxies,
  onRefreshBriefing,
  onUpdateStation,
  onMissionModeChange,
  onOpenSettings,
}: StarshipStationProps) {
  const currentMode = station.active_mission_mode || "command";
  const [collapsedZones, setCollapsedZones] = useState<Record<StationZone, boolean>>({
    briefing: station.layout_config.zones.briefing.collapsed,
    alerts: station.layout_config.zones.alerts.collapsed,
    queues: station.layout_config.zones.queues.collapsed,
    myWork: station.layout_config.zones.myWork.collapsed,
    tools: false,
  });
  
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showWelcome, setShowWelcome] = useState(true);
  const [greeting, setGreeting] = useState("Welcome");
  const [todayLabel, setTodayLabel] = useState("Today");

  useEffect(() => {
    const timer = setTimeout(() => setShowWelcome(false), 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    setTodayLabel(
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    );
  }, []);

  const toggleZone = (zone: StationZone) => {
    setCollapsedZones(prev => ({ ...prev, [zone]: !prev[zone] }));
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await onRefreshBriefing?.();
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  return (
    <TooltipProvider>
      <div className="h-full overflow-auto pb-24 orbit-scrollbar">
        {/* Starship Background */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute inset-0 orbit-aurora opacity-30" />
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
          <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/5 rounded-full blur-3xl" />
        </div>

        <div className="relative orbit-page space-y-6">
          {/* Welcome Header */}
          <AnimatePresence>
            {showWelcome && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="text-center py-8"
              >
                <motion.div
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                  className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 mb-4"
                >
                  <Rocket className="w-8 h-8 text-primary" />
                </motion.div>
                <h1 className="text-3xl font-bold text-foreground mb-2">
                  {greeting}, Commander
                </h1>
                <p className="text-muted-foreground">
                  Your Starship Command Station is ready
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Station Header */}
          <GettingStartedCard compact />

          <LearnSpot id="station.header" className="block">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="flex items-center justify-between"
            data-tour="station-header"
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-border">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {station.role_template === "custom" 
                    ? "Command Station" 
                    : `${station.role_template.charAt(0).toUpperCase() + station.role_template.slice(1)} Station`
                  }
                </h2>
                <p className="text-sm text-muted-foreground" suppressHydrationWarning>
                  {todayLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Mission Mode Selector */}
              <LearnSpot id="station.mission-modes">
              <FeatureTip tipId="station.mission-modes">
              <MissionModeSelector
                currentMode={currentMode}
                config={station.mission_mode_config || {
                  focus: { pomodoroMinutes: 25, breakMinutes: 5, hideNotifications: true, hideDock: false, showOnlyCurrentTask: true },
                  triage: { showQueuesFirst: true, autoClaimEnabled: false, slaWarningMinutes: 30 },
                  leadership: { showTeamWorkload: true, showEscalations: true, showKPIs: true, refreshIntervalSeconds: 60 },
                  deep_work: { dndEnabled: true, hideNotifications: true, minimizeDock: true, blockDuration: 90 },
                }}
                onModeChange={(mode) => onMissionModeChange?.(mode)}
                activatedAt={station.mission_mode_activated_at}
                compact
              />
              </FeatureTip>
              </LearnSpot>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleRefresh}
                    className="text-muted-foreground hover:text-foreground"
                    disabled={isRefreshing}
                  >
                    <RefreshCw className={cn(
                      "w-4 h-4",
                      isRefreshing && "animate-spin"
                    )} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Refresh Briefing</TooltipContent>
              </Tooltip>

              <LearnSpot id="station.settings">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={onOpenSettings}
                    aria-label="Change Station role"
                  >
                    <Settings className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Station Settings</TooltipContent>
              </Tooltip>
              </LearnSpot>
            </div>
          </motion.div>
          </LearnSpot>

          {/* ZONE: Mission Briefing (Top Center) */}
          <LearnSpot id="station.briefing" className="block">
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            data-tour="mission-briefing"
          >
            <StationZoneHeader
              title={station.layout_config.zones.briefing.title || "Mission Briefing"}
              zone="briefing"
              collapsed={collapsedZones.briefing}
              onToggle={() => toggleZone("briefing")}
              accentColor="cyan"
            />
            <AnimatePresence>
              {!collapsedZones.briefing && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <MissionBriefing 
                    data={briefingData} 
                    config={station.briefing_config}
                    lastUpdated={station.last_briefing_at}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.section>
          </LearnSpot>

          {/* Live Console Strips */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ZONE: Alerts & Mentions */}
            <LearnSpot id="station.alerts" className="block">
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              data-tour="station-alerts"
            >
              <StationZoneHeader
                title={station.layout_config.zones.alerts.title || "Alerts & Mentions"}
                zone="alerts"
                collapsed={collapsedZones.alerts}
                onToggle={() => toggleZone("alerts")}
                accentColor="amber"
                badge={briefingData?.mentions?.unread}
              />
              <AnimatePresence>
                {!collapsedZones.alerts && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <LiveConsoleStrip
                      type="alerts"
                      workspaceId={workspaceId}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
            </LearnSpot>

            {/* ZONE: Queues */}
            <LearnSpot id="station.queues" className="block">
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              data-tour="station-queues"
            >
              <StationZoneHeader
                title={station.layout_config.zones.queues.title || "Queues"}
                zone="queues"
                collapsed={collapsedZones.queues}
                onToggle={() => toggleZone("queues")}
                accentColor="violet"
              />
              <AnimatePresence>
                {!collapsedZones.queues && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <QueueWidget workspaceId={workspaceId} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
            </LearnSpot>

            {/* ZONE: My Work */}
            <LearnSpot id="station.my-work" className="block">
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              data-tour="station-work"
            >
              <StationZoneHeader
                title={station.layout_config.zones.myWork.title || "My Work"}
                zone="myWork"
                collapsed={collapsedZones.myWork}
                onToggle={() => toggleZone("myWork")}
                accentColor="emerald"
                badge={briefingData?.tasks?.dueToday}
              />
              <AnimatePresence>
                {!collapsedZones.myWork && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <LiveConsoleStrip
                      type="myWork"
                      workspaceId={workspaceId}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
            </LearnSpot>
          </div>

          <LearnSpot id="station.widgets" className="block">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <TeamWorkloadWidget workspaceId={workspaceId} />
            <IntegrationSignalsWidget workspaceId={workspaceId} />
          </div>
          </LearnSpot>

          {/* ZONE: Galaxy Quicklinks */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
          >
            <GalaxyQuicklinks 
              galaxies={galaxies}
              pinnedGalaxyIds={station.layout_config.pinnedGalaxies}
            />
          </motion.section>
        </div>
      </div>
    </TooltipProvider>
  );
}

