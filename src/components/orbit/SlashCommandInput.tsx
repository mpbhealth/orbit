"use client";

import { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Plus,
  MessageSquare,
  AtSign,
  Zap,
  Sparkles,
  Search,
  Focus,
  Timer,
  LayoutGrid,
  Calendar,
  User,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useRouter } from "next/navigation";
import { useWorkspace } from "@/providers/workspace-provider";
import { APP, workspacePath } from "@/lib/nav";

interface SlashCommandInputProps {
  onClose: () => void;
  onCommand: (command: string) => void;
}

interface SlashCommand {
  id: string;
  command: string;
  label: string;
  description: string;
  icon: React.ElementType;
  action?: () => void;
}

export function SlashCommandInput({ onClose, onCommand }: SlashCommandInputProps) {
  const router = useRouter();
  const { currentWorkspace } = useWorkspace();
  
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands: SlashCommand[] = [
    { id: "quick-add", command: "add", label: "Add Item", description: "Create a new task or item", icon: Plus },
    { id: "message", command: "msg", label: "Send Message", description: "Send a message to a channel", icon: MessageSquare },
    { id: "inbox", command: "inbox", label: "Open Inbox", description: "View your mentions and notifications", icon: AtSign },
    { id: "automations", command: "auto", label: "Automations", description: "Create or manage automations", icon: Zap },
    { id: "ai-copilot", command: "ai", label: "ARYX Navigator", description: "Ask ARYX Navigator about work", icon: Sparkles },
    { id: "search", command: "search", label: "Search", description: "Search across everything", icon: Search },
    { id: "focus", command: "focus", label: "Focus Mode", description: "View your focus tasks", icon: Focus },
    { id: "timer", command: "timer", label: "Start Timer", description: "Start a deep work timer", icon: Timer },
    { 
      id: "board", 
      command: "board", 
      label: "Go to Board", 
      description: "Navigate to a board", 
      icon: LayoutGrid,
      action: () => currentWorkspace && router.push(workspacePath(currentWorkspace.id, "boards")),
    },
    { 
      id: "calendar", 
      command: "cal", 
      label: "Calendar View", 
      description: "Open calendar view", 
      icon: Calendar,
      action: () => currentWorkspace && router.push(workspacePath(currentWorkspace.id, "calendar")),
    },
    { 
      id: "mywork", 
      command: "my", 
      label: "My Work", 
      description: "View all your tasks", 
      icon: User,
      action: () => router.push(APP.myWork),
    },
    { 
      id: "settings", 
      command: "settings", 
      label: "Settings", 
      description: "Open workspace settings", 
      icon: Settings,
      action: () => currentWorkspace && router.push(workspacePath(currentWorkspace.id, "settings")),
    },
  ];

  const filteredCommands = query
    ? commands.filter(
        (cmd) =>
          cmd.command.toLowerCase().includes(query.toLowerCase()) ||
          cmd.label.toLowerCase().includes(query.toLowerCase())
      )
    : commands;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredCommands.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const selected = filteredCommands[selectedIndex];
      if (selected) {
        if (selected.action) {
          selected.action();
          onClose();
        } else {
          onCommand(selected.id);
        }
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 pointer-events-auto"
    >
      <div className={cn(
        "w-[400px] rounded-2xl overflow-hidden",
        "bg-background/95 dark:bg-background/90",
        "backdrop-blur-xl backdrop-saturate-150",
        "border border-border/50 dark:border-white/10",
        "shadow-2xl shadow-black/20",
      )}>
        {/* Input */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/50">
          <span className="text-lg font-mono text-primary">/</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command..."
            className="flex-1 bg-transparent border-0 outline-none text-sm placeholder:text-muted-foreground"
          />
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Commands */}
        <div className="max-h-[300px] overflow-auto p-2">
          {filteredCommands.map((cmd, index) => (
            <motion.button
              key={cmd.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.02 }}
              onClick={() => {
                if (cmd.action) {
                  cmd.action();
                  onClose();
                } else {
                  onCommand(cmd.id);
                }
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left",
                "transition-colors",
                index === selectedIndex
                  ? "bg-accent text-accent-foreground"
                  : "hover:bg-accent/50 hover:text-accent-foreground"
              )}
            >
              <cmd.icon className="w-4 h-4 text-muted-foreground" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{cmd.label}</span>
                  <code className="text-xs text-muted-foreground font-mono">
                    /{cmd.command}
                  </code>
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {cmd.description}
                </div>
              </div>
            </motion.button>
          ))}

          {filteredCommands.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No commands found
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

