"use client";

import { motion } from "framer-motion";
import { ChevronDown, ChevronUp, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { StationZone } from "@/types/station.types";
import { Button } from "@/components/ui/button";

interface StationZoneHeaderProps {
  title: string;
  zone: StationZone;
  collapsed: boolean;
  onToggle: () => void;
  onExpand?: () => void;
  accentColor?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  badge?: number;
}

const accentStyles = {
  cyan: {
    border: "border-cyan-500/30",
    bg: "bg-cyan-500/10",
    text: "text-cyan-700 dark:text-cyan-400",
    glow: "shadow-cyan-500/20",
  },
  violet: {
    border: "border-violet-500/30",
    bg: "bg-violet-500/10",
    text: "text-violet-600 dark:text-violet-400",
    glow: "shadow-violet-500/20",
  },
  emerald: {
    border: "border-emerald-500/30",
    bg: "bg-emerald-500/10",
    text: "text-emerald-600 dark:text-emerald-400",
    glow: "shadow-emerald-500/20",
  },
  amber: {
    border: "border-amber-500/30",
    bg: "bg-amber-500/10",
    text: "text-amber-600 dark:text-amber-400",
    glow: "shadow-amber-500/20",
  },
  rose: {
    border: "border-rose-500/30",
    bg: "bg-rose-500/10",
    text: "text-rose-600 dark:text-rose-400",
    glow: "shadow-rose-500/20",
  },
};

export function StationZoneHeader({
  title,
  zone,
  collapsed,
  onToggle,
  onExpand,
  accentColor = "cyan",
  badge,
}: StationZoneHeaderProps) {
  const styles = accentStyles[accentColor];

  return (
    <div className="flex items-center justify-between mb-3">
      <button
        onClick={onToggle}
        className="flex items-center gap-2 group"
      >
        <div className={cn(
          "w-1 h-6 rounded-full transition-all",
          styles.bg,
          !collapsed && styles.border,
          !collapsed && "shadow-lg",
          !collapsed && styles.glow
        )} />
        <h3 className={cn(
          "text-sm font-semibold uppercase tracking-wider transition-colors",
          collapsed ? "text-foreground/70" : styles.text
        )}>
          {title}
        </h3>
        {badge !== undefined && badge > 0 && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={cn(
              "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5",
              "text-xs font-bold rounded-full",
              styles.bg,
              styles.text,
              styles.border,
              "border"
            )}
          >
            {badge > 99 ? "99+" : badge}
          </motion.span>
        )}
        <motion.div
          animate={{ rotate: collapsed ? 0 : 180 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronDown className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
        </motion.div>
      </button>

      {onExpand && !collapsed && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onExpand}
          className="w-6 h-6 text-muted-foreground hover:text-foreground"
        >
          <Maximize2 className="w-3 h-3" />
        </Button>
      )}
    </div>
  );
}

