"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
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
  Command,
  X,
  ChevronUp,
  LayoutGrid,
  Calendar,
  Clock,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { useUser } from "@/providers/supabase-provider";
import { Button } from "@/components/ui/button";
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

export interface DockAction {
  id: string;
  icon: React.ElementType;
  label: string;
  shortcut?: string;
  color?: string;
  badge?: number;
  onClick?: () => void;
}

const defaultDockActions: DockAction[] = [
  { id: "quick-add", icon: Plus, label: "Quick Add", shortcut: "N", color: "emerald" },
  { id: "message", icon: MessageSquare, label: "Message", shortcut: "M", color: "blue" },
  { id: "inbox", icon: AtSign, label: "Mentions", shortcut: "I", color: "amber" },
  { id: "automations", icon: Zap, label: "Automations", shortcut: "A", color: "purple" },
  { id: "ai-copilot", icon: Sparkles, label: "AI Copilot", shortcut: "⌥⌘K", color: "rose" },
  { id: "search", icon: Search, label: "Search", shortcut: "⌘K", color: "sky" },
  { id: "focus", icon: Focus, label: "Focus Mode", shortcut: "F", color: "indigo" },
  { id: "timer", icon: Timer, label: "Timer", shortcut: "T", color: "teal" },
  { id: "recorder", icon: Mic, label: "Voice Note", shortcut: "R", color: "orange" },
];

export function CommandDock() {
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();
  const { user } = useUser();
  
  const [isExpanded, setIsExpanded] = useState(false);
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [showSlashCommand, setShowSlashCommand] = useState(false);
  const [mentionCount, setMentionCount] = useState(0);
  const [dockActions, setDockActions] = useState<DockAction[]>(defaultDockActions);
  
  const dockRef = useRef<HTMLDivElement>(null);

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
          if (e2.key === "b" && currentWorkspace) {
            router.push(`/workspaces/${currentWorkspace.id}/boards`);
          } else if (e2.key === "m") {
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
      case "quick-add":
        setActivePanel(activePanel === "quick-add" ? null : "quick-add");
        break;
      case "message":
        if (currentWorkspace) {
          router.push(`/workspaces/${currentWorkspace.id}/messages`);
        }
        break;
      case "inbox":
        router.push("/notifications");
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
          <div className={cn(
            "relative flex items-center gap-1 px-2 py-2 rounded-2xl",
            "bg-background/70 dark:bg-background/50",
            "backdrop-blur-xl backdrop-saturate-150",
            "border border-border/50 dark:border-white/10",
            "shadow-lg shadow-black/5 dark:shadow-black/20",
            "ring-1 ring-white/10 dark:ring-white/5",
          )}>
            {/* Dock glow effect */}
            <div className="absolute inset-0 rounded-2xl bg-gradient-to-t from-primary/5 to-transparent pointer-events-none" />
            
            {/* Dock Actions */}
            {dockActions.map((action, index) => (
              <DockItem
                key={action.id}
                action={action}
                isActive={activePanel === action.id}
                onClick={() => handleDockAction(action.id)}
                index={index}
              />
            ))}

            {/* Separator */}
            <div className="w-px h-8 bg-border/50 mx-1" />

            {/* Command hint */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setShowSlashCommand(true)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
                    "text-xs text-muted-foreground",
                    "hover:bg-accent/50 transition-colors",
                    "border border-border/50"
                  )}
                >
                  <span className="font-mono">/</span>
                  <span className="hidden sm:inline">command</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">
                <p>Press <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs">/</kbd> for commands</p>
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

function DockItem({ action, isActive, onClick, index }: DockItemProps) {
  const Icon = action.icon;
  
  const colorMap: Record<string, string> = {
    emerald: "hover:bg-emerald-500/10 hover:text-emerald-500 hover:border-emerald-500/30",
    blue: "hover:bg-blue-500/10 hover:text-blue-500 hover:border-blue-500/30",
    amber: "hover:bg-amber-500/10 hover:text-amber-500 hover:border-amber-500/30",
    purple: "hover:bg-purple-500/10 hover:text-purple-500 hover:border-purple-500/30",
    rose: "hover:bg-rose-500/10 hover:text-rose-500 hover:border-rose-500/30",
    sky: "hover:bg-sky-500/10 hover:text-sky-500 hover:border-sky-500/30",
    indigo: "hover:bg-indigo-500/10 hover:text-indigo-500 hover:border-indigo-500/30",
    teal: "hover:bg-teal-500/10 hover:text-teal-500 hover:border-teal-500/30",
    orange: "hover:bg-orange-500/10 hover:text-orange-500 hover:border-orange-500/30",
  };

  const activeColorMap: Record<string, string> = {
    emerald: "bg-emerald-500/20 text-emerald-500 border-emerald-500/50",
    blue: "bg-blue-500/20 text-blue-500 border-blue-500/50",
    amber: "bg-amber-500/20 text-amber-500 border-amber-500/50",
    purple: "bg-purple-500/20 text-purple-500 border-purple-500/50",
    rose: "bg-rose-500/20 text-rose-500 border-rose-500/50",
    sky: "bg-sky-500/20 text-sky-500 border-sky-500/50",
    indigo: "bg-indigo-500/20 text-indigo-500 border-indigo-500/50",
    teal: "bg-teal-500/20 text-teal-500 border-teal-500/50",
    orange: "bg-orange-500/20 text-orange-500 border-orange-500/50",
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <motion.button
          whileHover={{ scale: 1.1, y: -4 }}
          whileTap={{ scale: 0.95 }}
          onClick={onClick}
          className={cn(
            "relative flex items-center justify-center w-11 h-11 rounded-xl",
            "text-muted-foreground border border-transparent",
            "transition-all duration-200",
            action.color && colorMap[action.color],
            isActive && action.color && activeColorMap[action.color],
          )}
        >
          <Icon className="w-5 h-5" />
          
          {/* Badge */}
          {action.badge && action.badge > 0 && (
            <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold text-white bg-red-500 rounded-full">
              {action.badge > 99 ? "99+" : action.badge}
            </span>
          )}
          
          {/* Active indicator */}
          {isActive && (
            <motion.div
              layoutId="dock-active-indicator"
              className="absolute -bottom-1 w-1 h-1 rounded-full bg-primary"
            />
          )}
        </motion.button>
      </TooltipTrigger>
      <TooltipContent side="top" className="flex items-center gap-2">
        <span>{action.label}</span>
        {action.shortcut && (
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">
            {action.shortcut}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

