"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Megaphone, 
  X, 
  CheckCircle, 
  AlertTriangle,
  AlertOctagon,
  PartyPopper,
  ChevronRight,
  ExternalLink,
  Clock,
  Timer,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Broadcast, BroadcastPriority } from "@/types/station.types";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow, differenceInSeconds, differenceInMinutes, differenceInHours, differenceInDays } from "date-fns";

interface BroadcastBannerProps {
  broadcasts: Broadcast[];
  onAcknowledge?: (broadcastId: string) => void;
  onDismiss?: (broadcastId: string) => void;
}

// Deadline Countdown Component
function DeadlineCountdown({ deadline }: { deadline: string }) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPast: boolean;
    isUrgent: boolean;
  } | null>(null);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const deadlineDate = new Date(deadline);
      const isPast = deadlineDate < now;

      if (isPast) {
        return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true, isUrgent: false };
      }

      const totalSeconds = differenceInSeconds(deadlineDate, now);
      const days = differenceInDays(deadlineDate, now);
      const hours = differenceInHours(deadlineDate, now) % 24;
      const minutes = differenceInMinutes(deadlineDate, now) % 60;
      const seconds = totalSeconds % 60;
      const isUrgent = totalSeconds < 24 * 60 * 60; // Less than 24 hours

      return { days, hours, minutes, seconds, isPast, isUrgent };
    };

    setTimeLeft(calculateTimeLeft());

    const interval = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(interval);
  }, [deadline]);

  if (!timeLeft) return null;

  if (timeLeft.isPast) {
    return (
      <span className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium">
        <AlertOctagon className="w-3 h-3" />
        Deadline passed
      </span>
    );
  }

  if (timeLeft.days > 7) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="w-3 h-3" />
        Due {formatDistanceToNow(new Date(deadline), { addSuffix: true })}
      </span>
    );
  }

  const urgencyClass = timeLeft.isUrgent
    ? "bg-rose-500/20 text-rose-600 dark:text-rose-400"
    : timeLeft.days < 3
    ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
    : "bg-slate-500/20 text-foreground";

  return (
    <span className={cn(
      "flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-mono font-medium",
      urgencyClass
    )}>
      <Timer className="w-3 h-3" />
      {timeLeft.days > 0 && <span>{timeLeft.days}d</span>}
      <span>{String(timeLeft.hours).padStart(2, "0")}h</span>
      <span>{String(timeLeft.minutes).padStart(2, "0")}m</span>
      {timeLeft.days === 0 && <span>{String(timeLeft.seconds).padStart(2, "0")}s</span>}
    </span>
  );
}

const priorityConfig: Record<BroadcastPriority, {
  icon: React.ElementType;
  bgGradient: string;
  borderColor: string;
  textColor: string;
  glowColor: string;
}> = {
  info: {
    icon: Megaphone,
    bgGradient: "from-cyan-500/10 via-transparent to-cyan-500/5",
    borderColor: "border-cyan-500/30",
    textColor: "text-cyan-700 dark:text-cyan-400",
    glowColor: "shadow-cyan-500/20",
  },
  warning: {
    icon: AlertTriangle,
    bgGradient: "from-amber-500/10 via-transparent to-amber-500/5",
    borderColor: "border-amber-500/30",
    textColor: "text-amber-600 dark:text-amber-400",
    glowColor: "shadow-amber-500/20",
  },
  critical: {
    icon: AlertOctagon,
    bgGradient: "from-rose-500/10 via-transparent to-rose-500/5",
    borderColor: "border-rose-500/30",
    textColor: "text-rose-600 dark:text-rose-400",
    glowColor: "shadow-rose-500/20",
  },
  celebration: {
    icon: PartyPopper,
    bgGradient: "from-violet-500/10 via-transparent to-violet-500/5",
    borderColor: "border-violet-500/30",
    textColor: "text-violet-600 dark:text-violet-400",
    glowColor: "shadow-violet-500/20",
  },
};

export function BroadcastBanner({
  broadcasts,
  onAcknowledge,
  onDismiss,
}: BroadcastBannerProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  // Filter out dismissed broadcasts
  const activeBroadcasts = broadcasts.filter(b => !dismissed.has(b.id));

  // Auto-rotate through multiple broadcasts
  useEffect(() => {
    if (activeBroadcasts.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % activeBroadcasts.length);
    }, 8000);

    return () => clearInterval(interval);
  }, [activeBroadcasts.length]);

  if (activeBroadcasts.length === 0) return null;

  const currentBroadcast = activeBroadcasts[currentIndex % activeBroadcasts.length];
  const config = priorityConfig[currentBroadcast.priority];
  const Icon = config.icon;

  const handleDismiss = () => {
    setDismissed(prev => new Set([...prev, currentBroadcast.id]));
    onDismiss?.(currentBroadcast.id);
  };

  const handleAcknowledge = () => {
    onAcknowledge?.(currentBroadcast.id);
    setDismissed(prev => new Set([...prev, currentBroadcast.id]));
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentBroadcast.id}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.3 }}
        className={cn(
          "relative overflow-hidden rounded-xl border",
          "bg-gradient-to-r",
          config.bgGradient,
          config.borderColor,
          "shadow-lg",
          config.glowColor
        )}
      >
        {/* Animated gradient background */}
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent animate-pulse" />

        <div className="relative flex items-start gap-4 p-4">
          {/* Icon */}
          <div className={cn(
            "flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center",
            "bg-muted border border-border"
          )}>
            <Icon className={cn("w-5 h-5", config.textColor)} />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <h4 className={cn("text-sm font-semibold", config.textColor)}>
                  {currentBroadcast.title}
                </h4>
                <p className="text-sm text-foreground mt-1 line-clamp-2">
                  {currentBroadcast.body}
                </p>
              </div>

              {/* Dismiss button */}
              {!currentBroadcast.requires_acknowledgement && (
                <button
                  onClick={handleDismiss}
                  className="flex-shrink-0 p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Meta & Actions */}
            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span suppressHydrationWarning>
                  {formatDistanceToNow(new Date(currentBroadcast.created_at), { addSuffix: true })}
                </span>
                {currentBroadcast.acknowledgement_deadline && (
                  <DeadlineCountdown deadline={currentBroadcast.acknowledgement_deadline} />
                )}
                {currentBroadcast.expires_at && !currentBroadcast.acknowledgement_deadline && (
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    Expires{" "}
                    <span suppressHydrationWarning>
                      {formatDistanceToNow(new Date(currentBroadcast.expires_at), { addSuffix: true })}
                    </span>
                  </span>
                )}
                {activeBroadcasts.length > 1 && (
                  <span className="text-muted-foreground">
                    {currentIndex + 1} of {activeBroadcasts.length}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {currentBroadcast.action_url && (
                  <a
                    href={currentBroadcast.action_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium",
                      "bg-muted hover:bg-muted text-foreground transition-colors"
                    )}
                  >
                    {currentBroadcast.action_label || "Learn more"}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}

                {currentBroadcast.requires_acknowledgement && !currentBroadcast.is_acknowledged && (
                  <Button
                    size="sm"
                    onClick={handleAcknowledge}
                    className={cn(
                      "h-7 text-xs font-medium",
                      config.textColor,
                      "bg-muted hover:bg-muted border",
                      config.borderColor
                    )}
                  >
                    <CheckCircle className="w-3 h-3 mr-1.5" />
                    Acknowledge
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Progress indicator for multiple broadcasts */}
        {activeBroadcasts.length > 1 && (
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-muted">
            <motion.div
              className={cn("h-full", config.textColor.replace("text-", "bg-"))}
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 8, ease: "linear" }}
              key={currentBroadcast.id}
            />
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

// Broadcast Console for Leaders to create broadcasts
export function BroadcastConsole() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="orbit-panel p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          <h4 className="text-sm font-semibold text-foreground">Broadcast Console</h4>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setIsOpen(true)}
          className="text-xs"
        >
          New Broadcast
        </Button>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 border border-border">
          <div>
            <p className="text-sm font-medium text-foreground">Active Broadcasts</p>
            <p className="text-xs text-muted-foreground">2 broadcasts running</p>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="p-3 rounded-lg bg-muted/40 text-center">
            <p className="text-lg font-bold text-cyan-700 dark:text-cyan-400">156</p>
            <p className="text-xs text-muted-foreground">Views today</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/40 text-center">
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">89%</p>
            <p className="text-xs text-muted-foreground">Acknowledged</p>
          </div>
        </div>
      </div>
    </div>
  );
}

