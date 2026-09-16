"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import { useRouter, usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp, MoreHorizontal, Settings } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getDockPrefs, toggleDockCollapsed } from "@/lib/actions/dock";
import {
  DOCK_ACTION_DEFS,
  DOCK_PREFS_UPDATED_EVENT,
  isDockLayout,
  overlayDockIcons,
  resolveDockIcon,
  type DockActionDef,
} from "@/lib/dock";
import type { DockLayout } from "@/types/database.types";
import { CommandDockSettings } from "@/components/settings/command-dock-settings";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useWorkspace } from "@/providers/workspace-provider";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { useIsCompact } from "@/providers/mobile-provider";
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
import { useAssistant } from "@/components/assistant/assistant-provider";
import { FeatureTip } from "@/components/learn/FeatureTip";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { APP, workspacePath } from "@/lib/nav";

const QuickAddDialog = dynamic(
  () => import("./QuickAddDialog").then((mod) => mod.QuickAddDialog),
  { ssr: false }
);
const FocusModePanel = dynamic(
  () => import("./FocusModePanel").then((mod) => mod.FocusModePanel),
  { ssr: false }
);
const AssistantChat = dynamic(
  () => import("@/components/assistant/assistant-chat").then((mod) => mod.AssistantChat),
  { ssr: false }
);
const SlashCommandInput = dynamic(
  () => import("./SlashCommandInput").then((mod) => mod.SlashCommandInput),
  { ssr: false }
);
const QuicklinksPanel = dynamic(
  () => import("./QuicklinksPanel").then((mod) => mod.QuicklinksPanel),
  { ssr: false }
);
const QueuesPanel = dynamic(
  () => import("./QueuesPanel").then((mod) => mod.QueuesPanel),
  { ssr: false }
);
const UniversalInbox = dynamic(
  () => import("./UniversalInbox").then((mod) => mod.UniversalInbox),
  { ssr: false }
);

export interface DockAction {
  id: string;
  icon: React.ElementType;
  iconName?: string;
  label: string;
  shortcut?: string;
  glow?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  badge?: number;
  onClick?: () => void;
  mobileNav?: boolean; // Show in mobile bottom nav
}

const GUEST_DOCK_IDS = new Set(["boards", "my-work", "learn", "search", "inbox"]);

const DOCK_SPOT_IDS: Record<string, string> = {
  station: "os.dock-station",
  "quick-add": "os.quickadd",
  queues: "os.queues",
  "universal-inbox": "os.inbox",
  quicklinks: "os.quicklinks",
  message: "os.messages",
  inbox: "os.mentions",
  "my-work": "os.mywork",
  boards: "os.boards",
  automations: "os.automations",
  search: "os.search",
  focus: "os.focus",
  "ai-copilot": "os.copilot",
  learn: "os.learn",
};

function dockActionsFromLayout(layout?: DockLayout | null, mentionCount = 0): DockAction[] {
  return overlayDockIcons(DOCK_ACTION_DEFS, layout).map((action: DockActionDef) => ({
    ...action,
    icon: resolveDockIcon(action.icon),
    iconName: action.icon,
    badge: action.id === "inbox" ? mentionCount : undefined,
  }));
}

export function CommandDock() {
  const router = useRouter();
  const pathname = usePathname();
  const { currentWorkspace } = useWorkspace();
  const { user } = useUser();
  const supabase = useSupabaseClient();
  const isMobile = useIsCompact();
  const { open: assistantOpen, shell: assistantShell, toggleAssistant, closeAssistant } = useAssistant();
  
  const [activePanel, setActivePanel] = useState<string | null>(null);
  const [showSlashCommand, setShowSlashCommand] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showDockSettings, setShowDockSettings] = useState(false);
  const [mentionCount, setMentionCount] = useState(0);
  const [dockActions, setDockActions] = useState<DockAction[]>(() => dockActionsFromLayout());
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const isGuest = Boolean(currentWorkspace?.isGuest);
  const visibleDockActions = isGuest
    ? dockActions.filter((action) => GUEST_DOCK_IDS.has(action.id))
    : dockActions;
  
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
          if (e2.key === "s" && currentWorkspace && !currentWorkspace.isGuest) {
            router.push(workspacePath(currentWorkspace.id, "station"));
          } else if (e2.key === "q" && currentWorkspace && !currentWorkspace.isGuest) {
            router.push(workspacePath(currentWorkspace.id, "quicklinks"));
          } else if (e2.key === "b" && currentWorkspace) {
            router.push(workspacePath(currentWorkspace.id, "boards"));
          } else if (e2.key === "w") {
            router.push(APP.myWork);
          } else if (e2.key === "h") {
            router.push(APP.learn);
          } else if (e2.key === "d" && currentWorkspace && !currentWorkspace.isGuest) {
            router.push(workspacePath(currentWorkspace.id, "dashboard"));
          } else if (e2.key === "a" && currentWorkspace && !currentWorkspace.isGuest) {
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

  const setCollapsed = useCallback(
    (collapsed: boolean) => {
      setDockCollapsed(collapsed);
      if (currentWorkspace?.id) {
        void toggleDockCollapsed(currentWorkspace.id, collapsed);
      }
    },
    [currentWorkspace?.id]
  );

  useEffect(() => {
    document.documentElement.dataset.dockCollapsed = dockCollapsed ? "true" : "false";
    return () => {
      delete document.documentElement.dataset.dockCollapsed;
    };
  }, [dockCollapsed]);

  useEffect(() => {
    if (!user) return;
    void supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .is("read_at", null)
      .then(({ count }) => setMentionCount(count ?? 0));
  }, [user, supabase]);

  useEffect(() => {
    if (!currentWorkspace?.id) {
      setDockActions(dockActionsFromLayout(null, mentionCount));
      return;
    }

    let cancelled = false;
    const apply = async () => {
      const layout = await getDockPrefs(currentWorkspace.id);
      if (cancelled) return;
      setDockActions(dockActionsFromLayout(layout, mentionCount));
      setDockCollapsed(Boolean(layout.collapsed));
    };

    void apply();
    const onUpdate = (event: Event) => {
      const layout = (event as CustomEvent<DockLayout | undefined>).detail;
      if (isDockLayout(layout)) {
        setDockActions(dockActionsFromLayout(layout, mentionCount));
        setDockCollapsed(Boolean(layout.collapsed));
        return;
      }
      void apply();
    };
    window.addEventListener(DOCK_PREFS_UPDATED_EVENT, onUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener(DOCK_PREFS_UPDATED_EVENT, onUpdate);
    };
  }, [currentWorkspace?.id, mentionCount]);

  if (!user) return null;

  const settingsDialog = currentWorkspace ? (
    <Dialog open={showDockSettings} onOpenChange={setShowDockSettings}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Command Dock</DialogTitle>
          <DialogDescription>Change the icons on your dock.</DialogDescription>
        </DialogHeader>
        <CommandDockSettings workspaceId={currentWorkspace.id} />
      </DialogContent>
    </Dialog>
  ) : null;

  // Mobile bottom navigation
  if (isMobile) {
    const mobileNavActions = visibleDockActions.filter(a => a.mobileNav);
    const moreActions = visibleDockActions.filter(a => !a.mobileNav);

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

        {dockCollapsed ? (
          <button
            type="button"
            data-tour="command-dock"
            onClick={() => setCollapsed(false)}
            className={cn(
              "fixed bottom-0 left-1/2 z-40 -translate-x-1/2",
              "flex h-8 items-center gap-1 rounded-t-lg border border-b-0 bg-card px-3",
              "text-xs text-muted-foreground safe-area-bottom"
            )}
            aria-label="Show command dock"
            aria-expanded={false}
          >
            <ChevronUp className="h-4 w-4" />
            Dock
          </button>
        ) : (
        <nav
          data-tour="command-dock"
          className={cn(
          "fixed bottom-0 left-0 right-0 z-40",
          "flex items-stretch justify-around",
          "bg-card border-t",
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
                <button
                  onClick={() => {
                    setShowMoreMenu(false);
                    setCollapsed(true);
                  }}
                  className={cn(
                    "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg",
                    "text-sm text-left",
                    "hover:bg-muted transition-colors",
                    "min-h-[44px]"
                  )}
                >
                  <ChevronDown className="w-5 h-5 text-muted-foreground" />
                  <span>Hide dock</span>
                </button>
                {currentWorkspace ? (
                  <button
                    onClick={() => {
                      setShowMoreMenu(false);
                      setShowDockSettings(true);
                    }}
                    className={cn(
                      "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg",
                      "text-sm text-left",
                      "hover:bg-muted transition-colors",
                      "min-h-[44px]"
                    )}
                  >
                    <Settings className="w-5 h-5 text-muted-foreground" />
                    <span>Dock settings</span>
                  </button>
                ) : null}
              </div>
            </PopoverContent>
          </Popover>
        </nav>
        )}
        {settingsDialog}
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

        {dockCollapsed ? (
          <button
            type="button"
            data-tour="command-dock"
            onClick={() => setCollapsed(false)}
            className={cn(
              "pointer-events-auto flex items-center gap-1 rounded-t-lg border border-b-0 bg-card px-3 py-1.5",
              "text-xs text-muted-foreground hover:text-foreground"
            )}
            aria-label="Show command dock"
            aria-expanded={false}
          >
            <ChevronUp className="h-4 w-4" />
            Dock
          </button>
        ) : (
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
            "orbit-dock border bg-card"
          )}>
            <div className="absolute inset-x-4 top-0 h-px bg-border" />
            
            <div className="flex items-center gap-1">
              {visibleDockActions.map((action, index) => (
                <LearnSpot key={action.id} id={DOCK_SPOT_IDS[action.id] ?? "os.dock-station"}>
                  <DockItem
                    action={action}
                    isActive={activePanel === action.id || activeAction === action.id}
                    onClick={() => handleDockAction(action.id)}
                    index={index}
                  />
                </LearnSpot>
              ))}
            </div>

            <div className="w-px h-8 orbit-divider mx-2" />

            <LearnSpot id="os.slash">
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
            </LearnSpot>

            {currentWorkspace ? (
              <LearnSpot id="os.dock-settings">
              <Tooltip>
                <TooltipTrigger asChild>
                  <motion.button
                    whileHover={{ scale: 1.12, y: -4 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setShowDockSettings(true)}
                    aria-label="Command Dock settings"
                    className={cn(
                      "orbit-dock-item",
                      "relative flex items-center justify-center w-11 h-11 rounded-xl",
                      "text-muted-foreground border border-transparent",
                      "transition-all duration-200",
                      "hover:text-foreground hover:bg-muted"
                    )}
                  >
                    <Settings className="w-5 h-5" strokeWidth={1.75} />
                  </motion.button>
                </TooltipTrigger>
                <TooltipContent side="top" className="orbit-panel-elevated px-3 py-2">
                  <span className="text-sm font-medium text-foreground">Dock settings</span>
                </TooltipContent>
              </Tooltip>
              </LearnSpot>
            ) : null}

            <Tooltip>
              <TooltipTrigger asChild>
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setCollapsed(true)}
                  aria-label="Hide command dock"
                  aria-expanded={true}
                  className={cn(
                    "relative flex items-center justify-center w-11 h-11 rounded-xl",
                    "text-muted-foreground hover:text-foreground hover:bg-muted",
                    "transition-all duration-200"
                  )}
                >
                  <ChevronDown className="w-5 h-5" strokeWidth={1.75} />
                </motion.button>
              </TooltipTrigger>
              <TooltipContent side="top" className="orbit-panel-elevated px-3 py-2">
                <span className="text-sm font-medium text-foreground">Hide dock</span>
              </TooltipContent>
            </Tooltip>
          </div>
        </motion.div>
        </FeatureTip>
        )}
        {settingsDialog}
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

  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-1",
        "flex-1 py-2 px-1 min-h-[60px]",
        "relative",
        "active:bg-muted/50 transition-colors",
        isActive ? "text-primary" : "text-muted-foreground"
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
            "absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary"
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

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <motion.button
          whileHover={{ scale: 1.12, y: -4 }}
          whileTap={{ scale: 0.95 }}
          onClick={onClick}
          aria-label={action.label}
          data-dock-action={action.id}
          data-dock-icon={action.iconName}
          className={cn(
            "orbit-dock-item",
            "relative flex items-center justify-center w-11 h-11 rounded-xl",
            "text-muted-foreground border border-transparent",
            "transition-all duration-200",
            "hover:text-foreground hover:bg-muted",
            isActive && "text-foreground bg-muted border-border",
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
              className="absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-primary"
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
