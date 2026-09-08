"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Headphones,
  TrendingUp,
  Calculator,
  Server,
  Crown,
  Rocket,
  Sparkles,
  Check,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { createStationFromTemplate } from "@/lib/actions/station";
import type { RoleTemplate, StationRole } from "@/types/station.types";

interface OnboardingClientProps {
  workspaceId: string;
  templates: RoleTemplate[];
  userId: string;
}

const roleIcons: Record<string, React.ElementType> = {
  concierge: Headphones,
  sales: TrendingUp,
  accounting: Calculator,
  it: Server,
  leadership: Crown,
  custom: Sparkles,
};

const roleColors: Record<string, { bg: string; border: string; glow: string; text: string }> = {
  concierge: {
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/30",
    glow: "shadow-[0_0_30px_rgba(6,182,212,0.15)]",
    text: "text-cyan-700 dark:text-cyan-400",
  },
  sales: {
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    glow: "shadow-[0_0_30px_rgba(16,185,129,0.15)]",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  accounting: {
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    glow: "shadow-[0_0_30px_rgba(245,158,11,0.15)]",
    text: "text-amber-600 dark:text-amber-400",
  },
  it: {
    bg: "bg-violet-500/10",
    border: "border-violet-500/30",
    glow: "shadow-[0_0_30px_rgba(139,92,246,0.15)]",
    text: "text-violet-600 dark:text-violet-400",
  },
  leadership: {
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    glow: "shadow-[0_0_30px_rgba(244,63,94,0.15)]",
    text: "text-rose-600 dark:text-rose-400",
  },
  custom: {
    bg: "bg-slate-500/10",
    border: "border-slate-500/30",
    glow: "shadow-[0_0_30px_rgba(100,116,139,0.15)]",
    text: "text-muted-foreground",
  },
};

export function OnboardingClient({ workspaceId, templates }: OnboardingClientProps) {
  const router = useRouter();
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleLaunchStation = () => {
    if (!selectedTemplate) return;

    setError(null);
    startTransition(async () => {
      const result = await createStationFromTemplate(
        workspaceId,
        selectedTemplate as StationRole
      );

      if (result.success) {
        router.push(`/workspaces/${workspaceId}/station?tour=welcome.station-dock`);
      } else {
        setError(result.error || "Failed to create station");
      }
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      {/* Animated background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-cyan-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-violet-500/5 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-gradient-radial from-cyan-500/3 to-transparent rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-5xl"
      >
        {/* Header */}
        <div className="text-center mb-12">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.1 }}
            className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-border mb-6"
          >
            <Rocket className="w-10 h-10 text-cyan-700 dark:text-cyan-400" />
          </motion.div>
          
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-4xl font-bold text-foreground mb-4"
          >
            Launch Your Station
          </motion.h1>
          
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg text-muted-foreground max-w-xl mx-auto"
          >
            Choose your role to set up a personalized command station with the tools and widgets you need.
          </motion.p>
        </div>

        {/* Role Template Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <AnimatePresence mode="popLayout">
            {templates.map((template, index) => {
              const Icon = roleIcons[template.role] || Sparkles;
              const colors = roleColors[template.role] || roleColors.custom;
              const isSelected = selectedTemplate === template.role;

              return (
                <motion.button
                  key={template.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * index }}
                  onClick={() => setSelectedTemplate(template.role)}
                  className={cn(
                    "relative p-6 rounded-2xl border text-left transition-all duration-300",
                    "bg-slate-900/50 backdrop-blur-xl",
                    "hover:scale-[1.02] hover:-translate-y-1",
                    isSelected
                      ? [colors.bg, colors.border, colors.glow, "ring-1 ring-white/10"]
                      : "border-border hover:border-border"
                  )}
                >
                  {/* Selection indicator */}
                  <AnimatePresence>
                    {isSelected && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className={cn(
                          "absolute top-4 right-4 w-6 h-6 rounded-full flex items-center justify-center",
                          colors.bg,
                          colors.border,
                          "border"
                        )}
                      >
                        <Check className={cn("w-4 h-4", colors.text)} />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Icon */}
                  <div
                    className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center mb-4",
                      colors.bg,
                      colors.border,
                      "border"
                    )}
                  >
                    <Icon className={cn("w-6 h-6", colors.text)} />
                  </div>

                  {/* Content */}
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    {template.name}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {template.description}
                  </p>

                  {/* Feature hints */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {getTemplateFeatures(template.role).map((feature) => (
                      <span
                        key={feature}
                        className={cn(
                          "px-2 py-0.5 text-xs rounded-full",
                          "bg-muted text-muted-foreground"
                        )}
                      >
                        {feature}
                      </span>
                    ))}
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        {/* Error message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="mb-4 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-center"
            >
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Launch Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="flex justify-center"
        >
          <button
            onClick={handleLaunchStation}
            disabled={!selectedTemplate || isPending}
            className={cn(
              "group relative flex items-center gap-3 px-8 py-4 rounded-2xl font-semibold text-lg",
              "transition-all duration-300",
              selectedTemplate
                ? [
                    "bg-gradient-to-r from-cyan-500 to-violet-500",
                    "text-white shadow-lg",
                    "hover:shadow-[0_0_40px_rgba(6,182,212,0.3)]",
                    "hover:scale-105",
                  ]
                : [
                    "bg-muted text-muted-foreground",
                    "cursor-not-allowed",
                  ],
              isPending && "opacity-75 cursor-wait"
            )}
          >
            {isPending ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Launching...</span>
              </>
            ) : (
              <>
                <Rocket className="w-5 h-5" />
                <span>Launch My Station</span>
                <ChevronRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </>
            )}
          </button>
        </motion.div>

        {/* Skip option */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
          className="text-center text-sm text-muted-foreground mt-6"
        >
          You can customize your station anytime after launching.
        </motion.p>
      </motion.div>
    </div>
  );
}

function getTemplateFeatures(key: string): string[] {
  const features: Record<string, string[]> = {
    concierge: ["Queue Widget", "Patient Check-in", "Quick Actions"],
    sales: ["Pipeline View", "KPI Dashboard", "Lead Forms"],
    accounting: ["Approvals", "Reports", "Invoice Tools"],
    it: ["Ticket Queue", "System Health", "DevOps Links"],
    leadership: ["Executive Brief", "Team Workload", "Strategic KPIs"],
    custom: ["Fully Custom", "Build Your Own"],
  };
  return features[key] || ["Custom Widgets"];
}


