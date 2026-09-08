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
  Rocket,
  Briefcase,
  Home,
  Inbox,
  MoreHorizontal,
  LayoutGrid,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useIsMobile } from "@/providers/mobile-provider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { QuickAddDialog } from "./QuickAddDialog";
import { FocusModePanel } from "./FocusModePanel";
import { AssistantChat } from "@/components/assistant/assistant-chat";
import { useAssistant } from "@/components/assistant/assistant-provider";
import { SlashCommandInput } from "./SlashCommandInput";
import { QuicklinksPanel } from "./QuicklinksPanel";
import { QueuesPanel } from "./QueuesPanel";
import { UniversalInbox } from "./UniversalInbox";
import { FeatureTip } from "@/components/learn/FeatureTip";
import { APP, workspacePath } from "@/lib/nav";

export interface DockAction {
  id: string;
  icon: React.ElementType;
  label: string;
  shortcut?: string;
  glow?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  badge?: number;
  onClick?: () => void;
  mobileNav?: boolean; // Show in mobile bottom nav
}

const defaultDockActions: DockAction[] = [
  { id: "station", icon: Home, label: "Station", shortcut: "G S", glow: "cyan", mobileNav: true },
  { id: "quick-add", icon: Plus, label: "Quick Add", shortcut: "N", glow: "emerald", mobileNav: true },
  { id: "universal-inbox", icon: Inbox, label: "Inbox", shortcut: "U", glow: "amber", mobileNav: true },
  { id: "queues", icon: Inbox, label: "Queues", shortcut: "Q", glow: "amber" },
  { id: "quicklinks", icon: Rocket, label: "Quicklinks", shortcut: "G Q", glow: "violet" },
  { id: "message", icon: MessageSquare, label: "Messages", shortcut: "M", glow: "cyan" },
  { id: "inbox", icon: AtSign, label: "Mentions", shortcut: "I", glow: "amber" },
  { id: "my-work", icon: Briefcase, label: "My Work", shortcut: "G W", glow: "cyan", mobileNav: true },
  { id: "boards", icon: LayoutGrid, label: "Boards", glow: "violet", mobileNav: true },
  { id: "automations", icon: Zap, label: "Automations", shortcut: "A", glow: "violet" },
  { id: "ai-copilot", icon: Sparkles, label: "AI Copilot", shortcut: "⌥⌘K", glow: "violet" },
  { id: "search", icon: Search, label: "Search", shortcut: "⌘K", glow: "cyan" },
  { id: "focus", icon: Focus, label: "Focus Mode", shortcut: "F", glow: "cyan" },
  { id: "learn", icon: BookOpen, label: "Learn", shortcut: "G H", glow: "cyan" },
];

export function CommandDock() {
  const router = useRouter();
  const pathname = usePathname();
  const { currentWorkspace } = useWorkspace();
  const { user } = useUser();
  const supabase = useSupabaseClient();
  const isMobile = useIsMobile();
  const { open: assistantOpen, shell: assistantShell, toggleAssistant, closeAssistant } = useAssistant();
  
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [showSlashCommand, setShowSlashCommand] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [mentionCount, setMentionCount] = useState(0);
  const [dockActions, setDockActions] = useState<DockAction[]>(defaultDockActions);
  
  const dockRef = useRef<HTMLDivElement>(null);

  // Get current page to highlight active action
  const getActiveAction = () => {
    if (!currentWorkspace) {
      if (pathname.includes("/my-work")) return "my-work";
      if (pathname.includes("/notifications")) return "inbox";
      return null;
    }
    if (pathname.includes("/station")) return "station";
    if (pathname.includes("/quicklinks")) return "quicklinks";
    if (pathname.includes("/messages")) return "message";
    if (pathname.includes("/my-work")) return "my-work";
    if (pathname.includes("/boards")) return "boards";
    return null;
  };

  const activeAction = getActiveAction();

  // Extract board ID and group ID from URL for AI context
  const boardContextMatch = pathname.match(/\/boards\/([^/]+)/);
  const currentBoardId = boardContextMatch ? boardContextMatch[1] : undefined;
  // Note: groupId would typically come from board state, not URL
  // For now, we'll pass undefined and let the user select in the panel

  // Handle keyboard shortcuts (desktop only)
  useEffect(() => {
    if (isMobile) return;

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

      if (e.key === "n" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("quick-add");
        return;
      }

      if (e.key === "f" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("focus");
        return;
      }

      if (e.key === "u" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("universal-inbox");
        return;
      }

      if (e.key === "q" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("queues");
        return;
      }

      if (e.key === "m" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("message");
        return;
      }

      if (e.key === "i" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("inbox");
        return;
      }

      if (e.key === "a" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        handleDockAction("automations");
        return;
      }

      // G shortcuts (go to)
      if (e.key === "g" && !isInputElement(e.target as Element)) {
        e.preventDefault();
        const handleSecondKey = (e2: KeyboardEvent) => {
          document.removeEventListener("keydown", handleSecondKey);
          if (e2.key === "s" && currentWorkspace) {
            router.push(workspacePath(currentWorkspace.id, "station"));
          } else if (e2.key === "q" && currentWorkspace) {
            router.push(workspacePath(currentWorkspace.id, "quicklinks"));
          } else if (e2.key === "b" && currentWorkspace) {
            router.push(workspacePath(currentWorkspace.id, "boards"));
          } else if (e2.key === "w") {
            router.push(APP.myWork);
          } else if (e2.key === "h") {
            router.push(APP.learn);
          } else if (e2.key === "d" && currentWorkspace) {
            router.push(workspacePath(currentWorkspace.id, "dashboard"));
          } else if (e2.key === "a" && currentWorkspace) {
            router.push(workspacePath(currentWorkspace.id, "automations"));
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
  }, [currentWorkspace, router, activePanel, showSlashCommand, isMobile]);

  const isInputElement = (element: Element) => {
    const tagName = element.tagName.toLowerCase();
    return (
      tagName === "input" ||
      tagName === "textarea" ||
      element.getAttribute("contenteditable") === "true"
    );
  };

  const handleDockAction = useCallback((actionId: string) => {
    setShowMoreMenu(false);
    
    switch (actionId) {
      case "station":
        if (currentWorkspace) {
          router.push(workspacePath(currentWorkspace.id, "station"));
        }
        break;
      case "quick-add":
        setActivePanel(activePanel === "quick-add" ? null : "quick-add");
        break;
      case "queues":
        setActivePanel(activePanel === "queues" ? null : "queues");
        break;
      case "universal-inbox":
        setActivePanel(activePanel === "universal-inbox" ? null : "universal-inbox");
        break;
      case "quicklinks":
        setActivePanel(activePanel === "quicklinks" ? null : "quicklinks");
        break;
      case "message":
        if (currentWorkspace) {
          router.push(workspacePath(currentWorkspace.id, "messages"));
        }
        break;
      case "inbox":
        router.push(APP.notifications);
        break;
      case "my-work":
        router.push(APP.myWork);
        break;
      case "boards":
        if (currentWorkspace) {
          router.push(workspacePath(currentWorkspace.id, "boards"));
        }
        break;
      case "automations":
        if (currentWorkspace) {
          router.push(workspacePath(currentWorkspace.id, "automations"));
        }
        break;
      case "timer":
        setActivePanel(activePanel === "focus" ? null : "focus");
        break;
      case "ai-copilot":
        toggleAssistant("dock");
        setActivePanel(activePanel === "ai-copilot" ? null : "ai-copilot");
        break;
      case "search":
        document.dispatchEvent(new CustomEvent("open-command-palette"));
        break;
      case "focus":
        setActivePanel(activePanel === "focus" ? null : "focus");
        break;
      case "learn":
        router.push(APP.learn);
        break;
    }
  }, [activePanel, currentWorkspace, router, toggleAssistant]);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null)
      .then(({ count }) => setMentionCount(count ?? 0));
  }, [user, supabase]);

  // Add badge to inbox action
  useEffect(() => {
    setDockActions(prev => 
      prev.map(action => 
        action.id === "inbox" ? { ...action, badge: mentionCount } : action
      )
    );
  }, [mentionCount]);

  if (!user) return null;

  // Mobile bottom navigation
  if (isMobile) {
    const mobileNavActions = dockActions.filter(a => a.mobileNav);
    const moreActions = dockActions.filter(a => !a.mobileNav);

    return (
      <>
        {/* Active Panel - Full screen on mobile */}
        <AnimatePresence>
          {activePanel && (
            <motion.div
              initial={{ opacity: 0, y: "100%" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed inset-0 z-50 bg-background"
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
              {activePanel === "queues" && currentWorkspace && (
                <QueuesPanel
                  workspaceId={currentWorkspace.id}
                  onClose={() => setActivePanel(null)}
                />
              )}
              {activePanel === "universal-inbox" && (
                <UniversalInbox onClose={() => setActivePanel(null)} />
              )}
              {activePanel === "focus" && (
                <FocusModePanel onClose={() => setActivePanel(null)} />
              )}
              {(activePanel === "ai-copilot" || (assistantOpen && assistantShell === "dock")) && (
                <AssistantChat
                  variant="dock"
                  onClose={() => {
                    setActivePanel(null);
                    closeAssistant();
                  }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile Bottom Nav */}
        <nav
          data-tour="command-dock"
          className={cn(
          "fixed bottom-0 left-0 right-0 z-40",
          "flex items-stretch justify-around",
          "bg-card/95 backdrop-blur-xl border-t",
          "safe-area-bottom"
        )}>
          {mobileNavActions.map((action) => (
            <MobileNavItem
              key={action.id}
              action={action}
              isActive={activeAction === action.id}
              onClick={() => handleDockAction(action.id)}
            />
          ))}
          
          {/* More menu */}
          <Popover open={showMoreMenu} onOpenChange={setShowMoreMenu}>
            <PopoverTrigger asChild>
              <button
                className={cn(
                  "flex flex-col items-center justify-center gap-1",
                  "flex-1 py-2 px-1 min-h-[60px]",
                  "text-muted-foreground",
                  "active:bg-muted/50 transition-colors"
                )}
              >
                <MoreHorizontal className="w-6 h-6" />
                <span className="text-[10px] font-medium">More</span>
              </button>
            </PopoverTrigger>
            <PopoverContent
              side="top"
              align="end"
              className="w-56 p-2 mb-2"
            >
              <div className="grid gap-1">
                {moreActions.map((action) => (
                  <button
                    key={action.id}
                    onClick={() => handleDockAction(action.id)}
                    className={cn(
                      "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg",
                      "text-sm text-left",
                      "hover:bg-muted transition-colors",
                      "min-h-[44px]"
                    )}
                  >
                    <action.icon className="w-5 h-5 text-muted-foreground" />
                    <span>{action.label}</span>
                    {action.badge && action.badge > 0 && (
                      <span className="ml-auto text-xs bg-rose-500 text-white px-1.5 py-0.5 rounded-full">
                        {action.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </nav>
      </>
    );
  }

  // Desktop dock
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
              {activePanel === "queues" && currentWorkspace && (
                <QueuesPanel
                  workspaceId={currentWorkspace.id}
                  onClose={() => setActivePanel(null)}
                />
              )}
              {activePanel === "universal-inbox" && (
                <UniversalInbox onClose={() => setActivePanel(null)} />
              )}
              {activePanel === "focus" && (
                <FocusModePanel onClose={() => setActivePanel(null)} />
              )}
              {(activePanel === "ai-copilot" || (assistantOpen && assistantShell === "dock")) && (
                <AssistantChat
                  variant="dock"
                  onClose={() => {
                    setActivePanel(null);
                    closeAssistant();
                  }}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* The Dock */}
        <FeatureTip tipId="os.dock-search" placement="top">
        <motion.div
          ref={dockRef}
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          className="pointer-events-auto"
          data-tour="command-dock"
        >
          <div className={cn(
            "relative flex items-center gap-1 px-3 py-2.5",
            "orbit-dock orbit-dock-gradient orbit-noise"
          )}>
            <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent" />
            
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

            <div className="w-px h-8 orbit-divider mx-2" />

            <Tooltip>
              <TooltipTrigger asChild>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setShowSlashCommand(true)}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-2 rounded-xl",
                    "text-sm text-foreground/85 hover:text-foreground",
                    "bg-muted hover:bg-muted/80",
                    "border border-border hover:border-foreground/20",
                    "transition-all duration-200"
                  )}
                >
                  <span className="font-mono text-primary/80">/</span>
                  <span className="hidden sm:inline font-medium">command</span>
                </motion.button>
              </TooltipTrigger>
              <TooltipContent side="top" className="orbit-panel-elevated px-3 py-2">
                <p className="flex items-center gap-2 text-sm text-foreground">
                  Press <kbd className="orbit-kbd">/</kbd> for quick commands
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
        </motion.div>
        </FeatureTip>
      </div>
    </TooltipProvider>
  );
}

interface MobileNavItemProps {
  action: DockAction;
  isActive: boolean;
  onClick: () => void;
}

function MobileNavItem({ action, isActive, onClick }: MobileNavItemProps) {
  const Icon = action.icon;
  
  const activeColorClass: Record<string, string> = {
    cyan: "text-cyan-500",
    violet: "text-violet-500",
    emerald: "text-emerald-500",
    amber: "text-amber-500",
    rose: "text-rose-500",
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-1",
        "flex-1 py-2 px-1 min-h-[60px]",
        "relative",
        "active:bg-muted/50 transition-colors",
        isActive 
          ? action.glow ? activeColorClass[action.glow] : "text-primary"
          : "text-muted-foreground"
      )}
    >
      <div className="relative">
        <Icon className="w-6 h-6" />
        {action.badge && action.badge > 0 && (
          <span className={cn(
            "absolute -top-1 -right-2",
            "flex items-center justify-center",
            "min-w-[16px] h-[16px] px-1",
            "text-[9px] font-bold text-white",
            "bg-rose-500 rounded-full"
          )}>
            {action.badge > 99 ? "99+" : action.badge}
          </span>
        )}
      </div>
      <span className="text-[10px] font-medium">{action.label}</span>
      
      {/* Active indicator */}
      {isActive && (
        <motion.div
          layoutId="mobile-nav-indicator"
          className={cn(
            "absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full",
            action.glow === "cyan" && "bg-cyan-500",
            action.glow === "violet" && "bg-violet-500",
            action.glow === "emerald" && "bg-emerald-500",
            action.glow === "amber" && "bg-amber-500",
            action.glow === "rose" && "bg-rose-500",
            !action.glow && "bg-primary"
          )}
        />
      )}
    </button>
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
    cyan: "hover:text-cyan-700 dark:hover:text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-500/25",
    violet: "hover:text-violet-700 dark:hover:text-violet-400 hover:bg-violet-500/10 hover:border-violet-500/25",
    emerald: "hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/25",
    amber: "hover:text-amber-700 dark:hover:text-amber-400 hover:bg-amber-500/10 hover:border-amber-500/25",
    rose: "hover:text-rose-700 dark:hover:text-rose-400 hover:bg-rose-500/10 hover:border-rose-500/25",
  };

  const activeClasses: Record<string, string> = {
    cyan: "text-cyan-700 dark:text-cyan-400 bg-cyan-500/15 border-cyan-500/30 shadow-orbit-glow-cyan",
    violet: "text-violet-700 dark:text-violet-400 bg-violet-500/15 border-violet-500/30 shadow-orbit-glow-violet",
    emerald: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/15 border-emerald-500/30 shadow-orbit-glow-emerald",
    amber: "text-amber-700 dark:text-amber-400 bg-amber-500/15 border-amber-500/30",
    rose: "text-rose-700 dark:text-rose-400 bg-rose-500/15 border-rose-500/30",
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
            "text-muted-foreground border border-transparent",
            "transition-all duration-200",
            action.glow && glowClasses[action.glow],
            action.glow && glowEffects[action.glow],
            isActive && action.glow && activeClasses[action.glow],
          )}
        >
          <Icon className="w-5 h-5" strokeWidth={1.75} />
          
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
                !action.glow && "bg-primary"
              )}
            />
          )}
        </motion.button>
      </TooltipTrigger>
      <TooltipContent side="top" className="orbit-panel-elevated px-3 py-2">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-foreground">{action.label}</span>
          {action.shortcut && (
            <kbd className="orbit-kbd">{action.shortcut}</kbd>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}
