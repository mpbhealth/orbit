"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Rocket,
  Target,
  Inbox,
  Crown,
  Moon,
  Play,
  Pause,
  RotateCcw,
  X,
  Clock,
  Zap,
  ChevronDown,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { 
  MissionMode, 
  MissionModeConfig,
  MISSION_MODE_DEFINITIONS,
} from "@/types/station.types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Icon mapping
const modeIcons: Record<MissionMode, React.ElementType> = {
  command: Rocket,
  focus: Target,
  triage: Inbox,
  leadership: Crown,
  deep_work: Moon,
};

const modeColors: Record<MissionMode, { bg: string; text: string; border: string; glow: string }> = {
  command: {
    bg: "bg-cyan-500/10",
    text: "text-cyan-700 dark:text-cyan-400",
    border: "border-cyan-500/30",
    glow: "shadow-[0_0_20px_rgba(34,211,238,0.3)]",
  },
  focus: {
    bg: "bg-emerald-500/10",
    text: "text-emerald-600 dark:text-emerald-400",
    border: "border-emerald-500/30",
    glow: "shadow-[0_0_20px_rgba(52,211,153,0.3)]",
  },
  triage: {
    bg: "bg-amber-500/10",
    text: "text-amber-600 dark:text-amber-400",
    border: "border-amber-500/30",
    glow: "shadow-[0_0_20px_rgba(251,191,36,0.3)]",
  },
  leadership: {
    bg: "bg-violet-500/10",
    text: "text-violet-600 dark:text-violet-400",
    border: "border-violet-500/30",
    glow: "shadow-[0_0_20px_rgba(139,92,246,0.3)]",
  },
  deep_work: {
    bg: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-400",
    border: "border-rose-500/30",
    glow: "shadow-[0_0_20px_rgba(251,113,133,0.3)]",
  },
};

interface MissionModeSelectorProps {
  currentMode: MissionMode;
  config: MissionModeConfig;
  onModeChange: (mode: MissionMode) => void;
  onConfigChange?: (config: Partial<MissionModeConfig>) => void;
  activatedAt?: string | null;
  /** Compact mode for dock/header integration */
  compact?: boolean;
}

export function MissionModeSelector({
  currentMode,
  config,
  onModeChange,
  onConfigChange,
  activatedAt,
  compact = false,
}: MissionModeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pomodoroTime, setPomodoroTime] = useState<number>(0);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pomodoroPhase, setPomodoroPhase] = useState<"work" | "break">("work");

  const currentDef = MISSION_MODE_DEFINITIONS[currentMode];
  const Icon = modeIcons[currentMode];
  const colors = modeColors[currentMode];

  // Pomodoro timer for Focus mode
  useEffect(() => {
    if (currentMode === "focus" && pomodoroRunning) {
      const interval = setInterval(() => {
        setPomodoroTime((prev) => {
          if (prev <= 0) {
            // Timer complete
            setPomodoroRunning(false);
            if (pomodoroPhase === "work") {
              setPomodoroPhase("break");
              return config.focus.breakMinutes * 60;
            } else {
              setPomodoroPhase("work");
              return config.focus.pomodoroMinutes * 60;
            }
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [currentMode, pomodoroRunning, pomodoroPhase, config.focus]);

  // Initialize pomodoro when entering focus mode
  useEffect(() => {
    if (currentMode === "focus" && pomodoroTime === 0) {
      setPomodoroTime(config.focus.pomodoroMinutes * 60);
      setPomodoroPhase("work");
    }
  }, [currentMode, config.focus.pomodoroMinutes, pomodoroTime]);

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleModeSelect = (mode: MissionMode) => {
    if (mode !== currentMode) {
      onModeChange(mode);
      // Reset pomodoro when leaving focus mode
      if (currentMode === "focus") {
        setPomodoroTime(0);
        setPomodoroRunning(false);
      }
    }
    setIsOpen(false);
  };

  const togglePomodoro = () => {
    setPomodoroRunning(!pomodoroRunning);
  };

  const resetPomodoro = () => {
    setPomodoroTime(config.focus.pomodoroMinutes * 60);
    setPomodoroPhase("work");
    setPomodoroRunning(false);
  };

  // Elapsed time since mode activation
  const getElapsedTime = useCallback((): string => {
    if (!activatedAt) return "";
    const elapsed = Math.floor((Date.now() - new Date(activatedAt).getTime()) / 60000);
    if (elapsed < 60) return `${elapsed}m`;
    return `${Math.floor(elapsed / 60)}h ${elapsed % 60}m`;
  }, [activatedAt]);

  if (compact) {
    return (
      <TooltipProvider>
        <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-xl",
                    "border transition-all",
                    colors.bg,
                    colors.border,
                    colors.text,
                    currentMode !== "command" && colors.glow
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-xs font-semibold">{currentDef.name}</span>
                  {currentMode === "focus" && pomodoroTime > 0 && (
                    <span className="text-[10px] font-mono opacity-80">
                      {formatTime(pomodoroTime)}
                    </span>
                  )}
                  <ChevronDown className="w-3 h-3 opacity-60" />
                </motion.button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p>{currentDef.description}</p>
              {currentDef.shortcut && (
                <kbd className="ml-2 orbit-kbd text-xs">{currentDef.shortcut}</kbd>
              )}
            </TooltipContent>
          </Tooltip>

          <DropdownMenuContent align="start" className="w-56 orbit-panel-elevated p-2">
            {Object.values(MISSION_MODE_DEFINITIONS).map((def) => {
              const ModeIcon = modeIcons[def.id];
              const modeColor = modeColors[def.id];
              const isActive = def.id === currentMode;

              return (
                <DropdownMenuItem
                  key={def.id}
                  onClick={() => handleModeSelect(def.id)}
                  className={cn(
                    "flex items-center gap-3 p-2 rounded-lg cursor-pointer",
                    isActive && modeColor.bg
                  )}
                >
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center",
                    modeColor.bg,
                    modeColor.border,
                    "border"
                  )}>
                    <ModeIcon className={cn("w-4 h-4", modeColor.text)} />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{def.name}</p>
                    <p className="text-xs text-muted-foreground">{def.description}</p>
                  </div>
                  {isActive && <Check className={cn("w-4 h-4", modeColor.text)} />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </TooltipProvider>
    );
  }

  // Full panel view
  return (
    <div className={cn(
      "rounded-2xl border p-4 transition-all",
      colors.bg,
      colors.border,
      currentMode !== "command" && colors.glow
    )}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <motion.div
            animate={currentMode !== "command" ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 2, repeat: Infinity }}
            className={cn(
              "w-12 h-12 rounded-xl flex items-center justify-center border",
              colors.bg,
              colors.border
            )}
          >
            <Icon className={cn("w-6 h-6", colors.text)} />
          </motion.div>
          <div>
            <h3 className="text-lg font-bold text-foreground">{currentDef.name} Mode</h3>
            <p className="text-sm text-muted-foreground">{currentDef.description}</p>
          </div>
        </div>
        {currentMode !== "command" && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onModeChange("command")}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="w-5 h-5" />
          </Button>
        )}
      </div>

      {/* Focus Mode: Pomodoro Timer */}
      {currentMode === "focus" && (
        <div className="bg-background/50 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            <span className={cn(
              "text-xs font-semibold uppercase tracking-wider",
              pomodoroPhase === "work" ? "text-emerald-600 dark:text-emerald-400" : "text-cyan-700 dark:text-cyan-400"
            )}>
              {pomodoroPhase === "work" ? "Focus Time" : "Break Time"}
            </span>
            <span className="text-xs text-muted-foreground">
              Pomodoro #{Math.floor(pomodoroTime / 60 / config.focus.pomodoroMinutes) + 1}
            </span>
          </div>
          
          <div className="text-center mb-4">
            <motion.div
              key={pomodoroTime}
              initial={{ scale: 1.1 }}
              animate={{ scale: 1 }}
              className={cn(
                "text-5xl font-mono font-bold tracking-tight",
                colors.text
              )}
            >
              {formatTime(pomodoroTime)}
            </motion.div>
          </div>

          <div className="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={togglePomodoro}
              className={cn("border", colors.border)}
            >
              {pomodoroRunning ? (
                <>
                  <Pause className="w-4 h-4 mr-2" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 mr-2" />
                  Start
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={resetPomodoro}
              className="text-muted-foreground"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset
            </Button>
          </div>
        </div>
      )}

      {/* Triage Mode: SLA indicator */}
      {currentMode === "triage" && (
        <div className="bg-background/50 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span className="text-sm font-medium">SLA Warning</span>
            </div>
            <span className="text-sm text-amber-600 dark:text-amber-400 font-mono">
              {config.triage.slaWarningMinutes}m threshold
            </span>
          </div>
        </div>
      )}

      {/* Deep Work Mode: Timer */}
      {currentMode === "deep_work" && activatedAt && (
        <div className="bg-background/50 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span className="text-sm font-medium">Deep Work Session</span>
            </div>
            <span className="text-sm text-rose-600 dark:text-rose-400 font-mono">
              {getElapsedTime()} / {config.deep_work.blockDuration}m
            </span>
          </div>
        </div>
      )}

      {/* Mode Selector Grid */}
      <div className="grid grid-cols-5 gap-2">
        {Object.values(MISSION_MODE_DEFINITIONS).map((def) => {
          const ModeIcon = modeIcons[def.id];
          const modeColor = modeColors[def.id];
          const isActive = def.id === currentMode;

          return (
            <motion.button
              key={def.id}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleModeSelect(def.id)}
              className={cn(
                "flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
                isActive
                  ? cn(modeColor.bg, modeColor.border, modeColor.text)
                  : "border-transparent hover:border-border hover:bg-muted/50 text-muted-foreground"
              )}
            >
              <ModeIcon className="w-5 h-5" />
              <span className="text-[10px] font-medium">{def.name}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Floating Mission Mode indicator for the Station header
 */
export function MissionModeBadge({
  mode,
  activatedAt,
  onClick,
}: {
  mode: MissionMode;
  activatedAt?: string | null;
  onClick?: () => void;
}) {
  const def = MISSION_MODE_DEFINITIONS[mode];
  const Icon = modeIcons[mode];
  const colors = modeColors[mode];

  if (mode === "command") return null;

  const getElapsed = () => {
    if (!activatedAt) return "";
    const mins = Math.floor((Date.now() - new Date(activatedAt).getTime()) / 60000);
    return `${mins}m`;
  };

  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.8, y: -10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: -10 }}
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-full",
        "border backdrop-blur-sm",
        colors.bg,
        colors.border,
        colors.text,
        colors.glow,
        "cursor-pointer hover:brightness-110 transition-all"
      )}
    >
      <motion.div
        animate={{ rotate: mode === "focus" ? 360 : 0 }}
        transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
      >
        <Icon className="w-4 h-4" />
      </motion.div>
      <span className="text-xs font-semibold">{def.name}</span>
      {activatedAt && (
        <span className="text-[10px] opacity-70">{getElapsed()}</span>
      )}
    </motion.button>
  );
}



