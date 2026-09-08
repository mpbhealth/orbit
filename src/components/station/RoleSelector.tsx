"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { 
  Headphones, 
  TrendingUp, 
  Calculator, 
  Server, 
  Crown,
  Settings,
  Check,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { StationRole, RoleTemplate } from "@/types/station.types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface RoleSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentRole?: StationRole;
  onSelectRole: (role: StationRole) => void;
  templates?: RoleTemplate[];
}

const roleIcons: Record<StationRole, React.ElementType> = {
  concierge: Headphones,
  sales: TrendingUp,
  accounting: Calculator,
  it: Server,
  leadership: Crown,
  custom: Settings,
};

const roleColors: Record<StationRole, { bg: string; border: string; text: string }> = {
  concierge: {
    bg: "bg-cyan-500/10",
    border: "border-cyan-500/30",
    text: "text-cyan-700 dark:text-cyan-400",
  },
  sales: {
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/30",
    text: "text-emerald-600 dark:text-emerald-400",
  },
  accounting: {
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    text: "text-amber-600 dark:text-amber-400",
  },
  it: {
    bg: "bg-violet-500/10",
    border: "border-violet-500/30",
    text: "text-violet-600 dark:text-violet-400",
  },
  leadership: {
    bg: "bg-rose-500/10",
    border: "border-rose-500/30",
    text: "text-rose-600 dark:text-rose-400",
  },
  custom: {
    bg: "bg-slate-500/10",
    border: "border-slate-500/30",
    text: "text-muted-foreground",
  },
};

const defaultRoleDescriptions: Record<StationRole, string> = {
  concierge: "Member support and service excellence. Includes ticket queues, SLA timers, and knowledge base links.",
  sales: "Lead management and pipeline tracking. Includes lead inbox, follow-up reminders, and quoting tools.",
  accounting: "Financial operations and approvals. Includes billing tasks, expense workflows, and exception alerts.",
  it: "Technical operations and incident management. Includes support queue, system health, and DevOps links.",
  leadership: "Strategic oversight and team management. Includes KPIs, team workload, and broadcast console.",
  custom: "Build your own station from scratch. Start with a blank slate and add exactly what you need.",
};

export function RoleSelector({
  open,
  onOpenChange,
  currentRole,
  onSelectRole,
  templates,
}: RoleSelectorProps) {
  const [selectedRole, setSelectedRole] = useState<StationRole | null>(currentRole || null);
  const [hoveredRole, setHoveredRole] = useState<StationRole | null>(null);

  const roles: StationRole[] = ["concierge", "sales", "accounting", "it", "leadership", "custom"];

  const handleConfirm = () => {
    if (selectedRole) {
      onSelectRole(selectedRole);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl orbit-panel-elevated">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-cyan-700 dark:text-cyan-400" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-foreground">
                Choose Your Station
              </DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Select a role template to configure your command station
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 py-4">
          {roles.map((role) => {
            const Icon = roleIcons[role];
            const colors = roleColors[role];
            const template = templates?.find(t => t.role === role);
            const isSelected = selectedRole === role;
            const isHovered = hoveredRole === role;

            return (
              <motion.button
                key={role}
                onMouseEnter={() => setHoveredRole(role)}
                onMouseLeave={() => setHoveredRole(null)}
                onClick={() => setSelectedRole(role)}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                className={cn(
                  "relative flex flex-col items-center p-6 rounded-xl border transition-all text-center",
                  "bg-muted/40 hover:bg-muted/70",
                  isSelected ? colors.border : "border-border",
                  isSelected && "ring-1 ring-offset-0",
                  isSelected && colors.text.replace("text-", "ring-")
                )}
              >
                {/* Selection indicator */}
                {isSelected && (
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute top-2 right-2"
                  >
                    <div className={cn(
                      "w-5 h-5 rounded-full flex items-center justify-center",
                      colors.bg,
                      colors.border,
                      "border"
                    )}>
                      <Check className={cn("w-3 h-3", colors.text)} />
                    </div>
                  </motion.div>
                )}

                <div className={cn(
                  "w-14 h-14 rounded-xl border flex items-center justify-center mb-4",
                  colors.bg,
                  colors.border,
                  "transition-all duration-200",
                  (isSelected || isHovered) && "shadow-lg",
                  (isSelected || isHovered) && colors.text.replace("text-", "shadow-").replace("-400", "-500/30")
                )}>
                  <Icon className={cn("w-7 h-7", colors.text)} />
                </div>

                <h4 className="text-sm font-semibold text-foreground capitalize mb-1">
                  {template?.name || role}
                </h4>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {template?.description || defaultRoleDescriptions[role]}
                </p>
              </motion.button>
            );
          })}
        </div>

        {/* Preview section */}
        {selectedRole && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 rounded-xl bg-muted/40 border border-border"
          >
            <h5 className="text-sm font-semibold text-foreground mb-2">
              What you&apos;ll get:
            </h5>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                Pre-configured widgets
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                Role-specific galaxies
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                Quick actions
              </div>
            </div>
          </motion.div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!selectedRole}
            className="orbit-btn-primary"
          >
            Apply Template
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

