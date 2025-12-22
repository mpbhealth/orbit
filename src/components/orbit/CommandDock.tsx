"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  MessageSquare,
  AtSign,
  Zap,
  Sparkles,
  Search,
  Focus,
  Timer,
  Mic,
  Rocket,
  Briefcase,
  Home,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { useUser } from "@/providers/supabase-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { QuickAddDialog } from "./QuickAddDialog";
import { FocusModePanel } from "./FocusModePanel";
import { AICopilotPanel } from "./AICopilotPanel";
import { SlashCommandInput } from "./SlashCommandInput";
import { QuicklinksPanel } from "./QuicklinksPanel";

export interface DockAction {
  id: string;
  icon: React.ElementType;
  label: string;
  shortcut?: string;
  glow?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  badge?: number;
  onClick?: () => void;
}

const defaultDockActions: DockAction[] = [
  { id: "station", icon: Home, label: "Station", shortcut: "G S", glow: "cyan" },
  { id: "quick-add", icon: Plus, label: "Quick Add", shortcut: "N", glow: "emerald" },
  { id: "quicklinks", icon: Rocket, label: "Quicklinks", shortcut: "G Q", glow: "violet" },
  { id: "message", icon: MessageSquare, label: "Messages", shortcut: "M", glow: "cyan" },
  { id: "inbox", icon: AtSign, label: "Mentions", shortcut: "I", glow: "amber" },
  { id: "my-work", icon: Briefcase, label: "My Work", shortcut: "G W", glow: "cyan" },
  { id: "automations", icon: Zap, label: "Automations", shortcut: "A", glow: "violet" },
  { id: "ai-copilot", icon: Sparkles, label: "AI Copilot", shortcut: "⌥⌘K", glow: "violet" },
  { id: "search", icon: Search, label: "Search", shortcut: "⌘K", glow: "cyan" },
  { id: "focus", icon: Focus, label: "Focus Mode", shortcut: "F", glow: "cyan" },
];

export function CommandDock() {
  const router = useRouter();
  const pathname = usePathname();
  const { currentWorkspace } = useWorkspace();
  const { user } = useUser();
  
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [showSlashCommand, setShowSlashCommand] = useState(false);
  const [mentionCount, setMentionCount] = useState(0);
  const [dockActions, setDockActions] = useState<DockAction[]>(defaultDockActions);
  
  const dockRef = useRef<HTMLDivElement>(null);

  // Get current page to highlight active action
  const getActiveAction = () => {
    if (!currentWorkspace) return null;
    if (pathname.includes("/station")) return "station";
    if (pathname.includes("/quicklinks")) return "quicklinks";
    if (pathname.includes("/messages")) return "message";
    if (pathname.includes("/my-work")) return "my-work";
    return null;
  };

  const activeAction = getActiveAction();

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K - Open command palette
      if ((e.metaKey || e.ctrlKey) && e.key === "k" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        handleDockAction("search");
        return;
      }

      // / - Open slash command input (when not in an input field)
      if (e.key === "/" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        setShowSlashCommand(true);
        return;
      }

      // Option+Cmd+K or Alt+Ctrl+K - AI Copilot
      if ((e.metaKey || e.ctrlKey) && e.altKey && e.key === "k") {
        e.preventDefault();
        handleDockAction("ai-copilot");
        return;
      }

      // G shortcuts (go to)
      if (e.key === "g" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        // Wait for next key
        const handleSecondKey = (e2: KeyboardEvent) => {
          document.removeEventListener("keydown", handleSecondKey);
          if (e2.key === "s" && currentWorkspace) {
            router.push(`/workspaces/${currentWorkspace.id}/station`);
          } else if (e2.key === "q" && currentWorkspace) {
            router.push(`/workspaces/${currentWorkspace.id}/quicklinks`);
          } else if (e2.key === "b" && currentWorkspace) {
            router.push(`/workspaces/${currentWorkspace.id}/boards`);
          } else if (e2.key === "w") {
            router.push("/my-work");
          } else if (e2.key === "d" && currentWorkspace) {
            router.push(`/workspaces/${currentWorkspace.id}/dashboard`);
          } else if (e2.key === "a" && currentWorkspace) {
            router.push(`/workspaces/${currentWorkspace.id}/automations`);
          }
        };
        document.addEventListener("keydown", handleSecondKey, { once: true });
        setTimeout(() => document.removeEventListener("keydown", handleSecondKey), 1500);
        return;
      }

      // Escape to close panels
      if (e.key === "Escape") {
        if (showSlashCommand) {
          setShowSlashCommand(false);
        } else if (activePanel) {
          setActivePanel(null);
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [currentWorkspace, router, activePanel, showSlashCommand]);

  const isInputElement = (element: Element) => {
    const tagName = element.tagName.toLowerCase();
    return (
      tagName === "input" ||
      tagName === "textarea" ||
      element.getAttribute("contenteditable") === "true"
    );
  };

  const handleDockAction = useCallback((actionId: string) => {
    switch (actionId) {
      case "station":
        if (currentWorkspace) {
          router.push(`/workspaces/${currentWorkspace.id}/station`);
        }
        break;
      case "quick-add":
        setActivePanel(activePanel === "quick-add" ? null : "quick-add");
        break;
      case "quicklinks":
        setActivePanel(activePanel === "quicklinks" ? null : "quicklinks");
        break;
      case "message":
        if (currentWorkspace) {
          router.push(`/workspaces/${currentWorkspace.id}/messages`);
        }
        break;
      case "inbox":
        router.push("/notifications");
        break;
      case "my-work":
        router.push("/my-work");
        break;
      case "automations":
        if (currentWorkspace) {
          router.push(`/workspaces/${currentWorkspace.id}/automations`);
        }
        break;
      case "ai-copilot":
        setActivePanel(activePanel === "ai-copilot" ? null : "ai-copilot");
        break;
      case "search":
        // Trigger the command palette (dispatch custom event)
        document.dispatchEvent(new CustomEvent("open-command-palette"));
        break;
      case "focus":
        setActivePanel(activePanel === "focus" ? null : "focus");
        break;
      case "timer":
        setActivePanel(activePanel === "timer" ? null : "timer");
        break;
      case "recorder":
        // TODO: Implement voice note recording
        break;
    }
  }, [activePanel, currentWorkspace, router]);

  // Update mention count from notifications (mock for now)
  useEffect(() => {
    // This would fetch from notifications table
    setMentionCount(3);
  }, []);

  // Add badge to inbox action
  useEffect(() => {
    setDockActions(prev => 
      prev.map(action => 
        action.id === "inbox" ? { ...action, badge: mentionCount } : action
      )
    );
  }, [mentionCount]);

  if (!user) return null;

  return (
    <TooltipProvider>
      <div className="fixed bottom-0 left-0 right-0 z-50 flex justify-center pointer-events-none pb-4">
        {/* Slash Command Input */}
        <AnimatePresence>
          {showSlashCommand && (
            <SlashCommandInput
              onClose={() => setShowSlashCommand(false)}
              onCommand={(command) => {
                setShowSlashCommand(false);
                handleDockAction(command);
              }}
            />
          )}
        </AnimatePresence>

        {/* Active Panel */}
        <AnimatePresence>
          {activePanel && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
              className="absolute bottom-20 pointer-events-auto"
            >
              {activePanel === "quick-add" && (
                <QuickAddDialog onClose={() => setActivePanel(null)} />
              )}
              {activePanel === "quicklinks" && currentWorkspace && (
                <QuicklinksPanel 
                  workspaceId={currentWorkspace.id}
                  onClose={() => setActivePanel(null)} 
                />
              )}
              {activePanel === "focus" && (
                <FocusModePanel onClose={() => setActivePanel(null)} />
              )}
              {activePanel === "ai-copilot" && (
                <AICopilotPanel onClose={() => setActivePanel(null)} />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* The Dock */}
        <motion.div
          ref={dockRef}
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="pointer-events-auto"
        >
          {/* Dock Container with Orbit styling */}
          <div className={cn(
            "relative flex items-center gap-1 px-3 py-2.5",
            "orbit-dock orbit-dock-gradient orbit-noise"
          )}>
            {/* Inner glow accent line */}
            <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent" />
            
            {/* Dock Actions */}
            <div className="flex items-center gap-1">
              {dockActions.map((action, index) => (
                <DockItem
                  key={action.id}
                  action={action}
                  isActive={activePanel === action.id || activeAction === action.id}
                  onClick={() => handleDockAction(action.id)}
                  index={index}
                />
              ))}
            </div>

            {/* Separator */}
            <div className="w-px h-8 orbit-divider mx-2" />

            {/* Command hint button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setShowSlashCommand(true)}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-2 rounded-xl",
                    "text-sm text-slate-400 hover:text-slate-200",
                    "bg-white/[0.03] hover:bg-white/[0.06]",
                    "border border-white/[0.06] hover:border-white/10",
                    "transition-all duration-200"
                  )}
                >
                  <span className="font-mono text-cyan-400/80">/</span>
                  <span className="hidden sm:inline font-medium">command</span>
                </motion.button>
              </TooltipTrigger>
              <TooltipContent 
                side="top" 
                className="orbit-panel-elevated px-3 py-2"
              >
                <p className="flex items-center gap-2 text-sm">
                  Press <kbd className="orbit-kbd">/</kbd> for quick commands
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
        </motion.div>
      </div>
    </TooltipProvider>
  );
}

interface DockItemProps {
  action: DockAction;
  isActive: boolean;
  onClick: () => void;
  index: number;
}

function DockItem({ action, isActive, onClick }: DockItemProps) {
  const Icon = action.icon;
  
  const glowClasses: Record<string, string> = {
    cyan: "hover:text-cyan-400 hover:bg-cyan-400/10 hover:border-cyan-400/20",
    violet: "hover:text-violet-400 hover:bg-violet-400/10 hover:border-violet-400/20",
    emerald: "hover:text-emerald-400 hover:bg-emerald-400/10 hover:border-emerald-400/20",
    amber: "hover:text-amber-400 hover:bg-amber-400/10 hover:border-amber-400/20",
    rose: "hover:text-rose-400 hover:bg-rose-400/10 hover:border-rose-400/20",
  };

  const activeClasses: Record<string, string> = {
    cyan: "text-cyan-400 bg-cyan-400/15 border-cyan-400/30 shadow-orbit-glow-cyan",
    violet: "text-violet-400 bg-violet-400/15 border-violet-400/30 shadow-orbit-glow-violet",
    emerald: "text-emerald-400 bg-emerald-400/15 border-emerald-400/30 shadow-orbit-glow-emerald",
    amber: "text-amber-400 bg-amber-400/15 border-amber-400/30",
    rose: "text-rose-400 bg-rose-400/15 border-rose-400/30",
  };

  const glowEffects: Record<string, string> = {
    cyan: "orbit-glow-cyan",
    violet: "orbit-glow-violet",
    emerald: "orbit-glow-emerald",
    amber: "orbit-glow-amber",
    rose: "orbit-glow-rose",
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <motion.button
          whileHover={{ scale: 1.12, y: -4 }}
          whileTap={{ scale: 0.95 }}
          onClick={onClick}
          className={cn(
            "orbit-dock-item",
            "relative flex items-center justify-center w-11 h-11 rounded-xl",
            "text-slate-400 border border-transparent",
            "transition-all duration-200",
            action.glow && glowClasses[action.glow],
            action.glow && glowEffects[action.glow],
            isActive && action.glow && activeClasses[action.glow],
          )}
        >
          <Icon className="w-5 h-5" strokeWidth={1.75} />
          
          {/* Badge */}
          {action.badge && action.badge > 0 && (
            <motion.span 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className={cn(
                "absolute -top-1 -right-1",
                "flex items-center justify-center",
                "min-w-[18px] h-[18px] px-1",
                "text-[10px] font-bold text-white",
                "bg-rose-500 rounded-full",
                "shadow-lg shadow-rose-500/30"
              )}
            >
              {action.badge > 99 ? "99+" : action.badge}
            </motion.span>
          )}
          
          {/* Active indicator dot */}
          {isActive && (
            <motion.div
              layoutId="dock-active-indicator"
              className={cn(
                "absolute -bottom-1 w-1.5 h-1.5 rounded-full",
                action.glow === "cyan" && "bg-cyan-400",
                action.glow === "violet" && "bg-violet-400",
                action.glow === "emerald" && "bg-emerald-400",
                action.glow === "amber" && "bg-amber-400",
                action.glow === "rose" && "bg-rose-400",
                !action.glow && "bg-cyan-400"
              )}
            />
          )}
        </motion.button>
      </TooltipTrigger>
      <TooltipContent 
        side="top" 
        className="orbit-panel-elevated px-3 py-2"
      >
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-slate-200">{action.label}</span>
          {action.shortcut && (
            <kbd className="orbit-kbd">
              {action.shortcut}
            </kbd>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
