"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Sparkles,
  FileText,
  Calendar,
  Zap,
  AlertTriangle,
  MessageSquare,
  Wand2,
  Loader2,
  Copy,
  Check,
  ChevronRight,
  ArrowLeft,
  Plus,
  ListChecks,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { useToast } from "@/lib/hooks/use-toast";
import { createItem } from "@/lib/actions/items";

interface AICopilotPanelProps {
  onClose: () => void;
  /** Optional board context for creating tasks */
  boardId?: string;
  /** Optional group ID for creating tasks */
  groupId?: string;
}

type AIAction = 
  | "summarize"
  | "daily-digest"
  | "generate-tasks"
  | "risk-radar"
  | "automation-from-english"
  | "rewrite";

interface AIActionConfig {
  id: AIAction;
  icon: React.ElementType;
  label: string;
  description: string;
  glow: "cyan" | "violet" | "emerald" | "amber" | "rose";
}

const aiActions: AIActionConfig[] = [
  {
    id: "summarize",
    icon: FileText,
    label: "Summarize Thread",
    description: "Get a summary of item comments & activity",
    glow: "cyan",
  },
  {
    id: "daily-digest",
    icon: Calendar,
    label: "Daily Digest",
    description: "Generate a digest of today's activity",
    glow: "emerald",
  },
  {
    id: "generate-tasks",
    icon: Wand2,
    label: "Generate Tasks",
    description: "Create tasks from text or messages",
    glow: "violet",
  },
  {
    id: "risk-radar",
    icon: AlertTriangle,
    label: "Risk Radar",
    description: "Identify blockers and overdue clusters",
    glow: "amber",
  },
  {
    id: "automation-from-english",
    icon: Zap,
    label: "Create Automation",
    description: "Describe a rule in plain English",
    glow: "rose",
  },
  {
    id: "rewrite",
    icon: MessageSquare,
    label: "Rewrite / Reply",
    description: "Generate professional responses",
    glow: "cyan",
  },
];

const glowColors: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  cyan: { 
    bg: "bg-cyan-400/10", 
    border: "border-cyan-400/20", 
    text: "text-cyan-300", 
    icon: "text-cyan-400 group-hover:text-cyan-300" 
  },
  violet: { 
    bg: "bg-violet-400/10", 
    border: "border-violet-400/20", 
    text: "text-violet-300", 
    icon: "text-violet-400 group-hover:text-violet-300" 
  },
  emerald: { 
    bg: "bg-emerald-400/10", 
    border: "border-emerald-400/20", 
    text: "text-emerald-300", 
    icon: "text-emerald-400 group-hover:text-emerald-300" 
  },
  amber: { 
    bg: "bg-amber-400/10", 
    border: "border-amber-400/20", 
    text: "text-amber-300", 
    icon: "text-amber-400 group-hover:text-amber-300" 
  },
  rose: { 
    bg: "bg-rose-400/10", 
    border: "border-rose-400/20", 
    text: "text-rose-300", 
    icon: "text-rose-400 group-hover:text-rose-300" 
  },
};

export function AICopilotPanel({ onClose, boardId, groupId }: AICopilotPanelProps) {
  const { currentWorkspace } = useWorkspace();
  const { toast } = useToast();
  
  const [selectedAction, setSelectedAction] = useState<AIAction | null>(null);
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isApplyingTasks, setIsApplyingTasks] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [parsedTasks, setParsedTasks] = useState<string[]>([]);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Parse tasks from AI result when action is generate-tasks
  useEffect(() => {
    if (selectedAction === "generate-tasks" && result) {
      const lines = result.split("\n").filter(line => line.trim());
      const tasks = lines
        .map(line => line.replace(/^[-*•\d.)\]]+\s*/, "").trim())
        .filter(line => line.length > 0 && line.length < 200);
      setParsedTasks(tasks);
    } else {
      setParsedTasks([]);
    }
  }, [result, selectedAction]);

  useEffect(() => {
    if (selectedAction && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [selectedAction]);

  const handleGenerate = async () => {
    if (!prompt.trim() || !selectedAction) return;

    setIsGenerating(true);
    setResult(null);

    try {
      const response = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: selectedAction,
          prompt: prompt.trim(),
          workspaceId: currentWorkspace?.id,
        }),
      });

      if (!response.ok) {
        throw new Error("AI request failed");
      }

      const data = await response.json();
      setResult(data.result);
    } catch (error) {
      toast({
        title: "AI Error",
        description: "Failed to generate response. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    if (result) {
      navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  /**
   * Apply generated tasks as actual items in the board
   */
  const handleApplyTasks = useCallback(async () => {
    if (!boardId || !groupId || parsedTasks.length === 0) {
      toast({
        title: "Cannot create tasks",
        description: "Please open AI Copilot from a board to create tasks directly.",
        variant: "destructive",
      });
      return;
    }

    setIsApplyingTasks(true);

    try {
      let createdCount = 0;
      
      for (const taskName of parsedTasks) {
        const formData = new FormData();
        formData.append("boardId", boardId);
        formData.append("groupId", groupId);
        formData.append("name", taskName);

        const result = await createItem(formData);
        if (result.success) {
          createdCount++;
        }
      }

      toast({
        title: "Tasks created!",
        description: `Successfully created ${createdCount} task${createdCount !== 1 ? "s" : ""} in your board.`,
      });

      // Clear result after applying
      setResult(null);
      setParsedTasks([]);
    } catch (error) {
      toast({
        title: "Failed to create tasks",
        description: "Some tasks could not be created. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsApplyingTasks(false);
    }
  }, [boardId, groupId, parsedTasks, toast]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      handleGenerate();
    }
  };

  const getPlaceholder = (): string => {
    switch (selectedAction) {
      case "summarize":
        return "Enter item name or paste thread content...";
      case "daily-digest":
        return "What would you like the digest to focus on?";
      case "generate-tasks":
        return "Paste text, meeting notes, or describe what needs to be done...";
      case "risk-radar":
        return "Describe the project or board to analyze...";
      case "automation-from-english":
        return 'e.g., "When status changes to Done, notify the Ops channel and archive after 7 days"';
      case "rewrite":
        return "Paste the message you want to rewrite or describe your reply...";
      default:
        return "Enter your prompt...";
    }
  };

  const selectedActionConfig = aiActions.find(a => a.id === selectedAction);

  return (
    <div className="orbit-panel-elevated w-[480px] max-h-[600px] overflow-hidden flex flex-col orbit-noise">
      {/* Header with violet accent line */}
      <div className="relative">
        <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-violet-400/40 dark:via-violet-400/40 to-transparent" />
        
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
          <div className="flex items-center gap-2 text-sm font-medium">
            <div className="relative flex items-center justify-center w-6 h-6 rounded-lg bg-violet-500/15 dark:bg-violet-400/15">
              <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              <div className="absolute inset-0 rounded-lg animate-pulse">
                <div className="w-full h-full rounded-lg bg-violet-500/20 dark:bg-violet-400/20 blur-sm" />
              </div>
            </div>
            <span className="text-foreground">AI Copilot</span>
            {selectedAction && (
              <>
                <ChevronRight className="w-3 h-3 text-muted-foreground" />
                <span className="text-muted-foreground">
                  {selectedActionConfig?.label}
                </span>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto orbit-scrollbar">
        <AnimatePresence mode="wait">
          {!selectedAction ? (
            <motion.div
              key="actions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-4 grid grid-cols-2 gap-2"
            >
              {aiActions.map((action, index) => {
                const colors = glowColors[action.glow];
                return (
                  <motion.button
                    key={action.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedAction(action.id)}
                    className={cn(
                      "flex flex-col gap-3 p-4 rounded-xl text-left",
                      "bg-muted/30 border border-border/50",
                      "hover:bg-muted/60 hover:border-border",
                      "transition-all duration-200 group"
                    )}
                  >
                    <div className={cn(
                      "flex items-center justify-center w-9 h-9 rounded-xl",
                      colors.bg, colors.border, "border"
                    )}>
                      <action.icon className={cn("w-4.5 h-4.5 transition-colors", colors.icon)} />
                    </div>
                    <div>
                      <div className="font-medium text-sm text-foreground">{action.label}</div>
                      <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                        {action.description}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="prompt"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="p-4 space-y-4"
            >
              <button
                onClick={() => {
                  setSelectedAction(null);
                  setPrompt("");
                  setResult(null);
                }}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                Back to actions
              </button>

              <div className="space-y-3">
                <textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={getPlaceholder()}
                  className={cn(
                    "w-full min-h-[120px] px-4 py-3 rounded-xl resize-none",
                    "bg-muted/50 border border-border",
                    "text-foreground placeholder:text-muted-foreground text-sm",
                    "focus:outline-none focus:border-secondary/50 focus:ring-2 focus:ring-secondary/10",
                    "transition-all duration-200"
                  )}
                />

                <button
                  onClick={handleGenerate}
                  disabled={!prompt.trim() || isGenerating}
                  className={cn(
                    "w-full flex items-center justify-center gap-2",
                    "orbit-btn-secondary px-4 py-2.5 font-medium",
                    "disabled:opacity-50 disabled:cursor-not-allowed"
                  )}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate
                    </>
                  )}
                </button>
              </div>

              {/* Result */}
              <AnimatePresence>
                {result && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">
                        Result {parsedTasks.length > 0 && `(${parsedTasks.length} tasks)`}
                      </span>
                      <div className="flex items-center gap-2">
                        {/* Apply Tasks button for generate-tasks action */}
                        {selectedAction === "generate-tasks" && parsedTasks.length > 0 && boardId && (
                          <button
                            onClick={handleApplyTasks}
                            disabled={isApplyingTasks}
                            className={cn(
                              "flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs",
                              "bg-primary/10 text-primary hover:bg-primary/20",
                              "transition-all duration-200",
                              "disabled:opacity-50 disabled:cursor-not-allowed"
                            )}
                          >
                            {isApplyingTasks ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Creating...
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                Apply Tasks
                              </>
                            )}
                          </button>
                        )}
                        <button
                          onClick={handleCopy}
                          className={cn(
                            "flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs",
                            "text-muted-foreground hover:text-foreground",
                            "hover:bg-muted transition-all duration-200"
                          )}
                        >
                          {copied ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                              <span className="text-emerald-500 dark:text-emerald-400">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <div className={cn(
                      "p-4 rounded-xl",
                      "bg-muted/30 border border-border/50"
                    )}>
                      {/* Show parsed tasks preview for generate-tasks */}
                      {selectedAction === "generate-tasks" && parsedTasks.length > 0 ? (
                        <div className="space-y-2">
                          {parsedTasks.map((task, index) => (
                            <div 
                              key={index}
                              className="flex items-center gap-2 text-sm text-foreground/80"
                            >
                              <ListChecks className="w-4 h-4 text-primary shrink-0" />
                              <span>{task}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <pre className="whitespace-pre-wrap text-sm font-mono text-foreground/80 leading-relaxed">
                          {result}
                        </pre>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-border/50 bg-muted/30">
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            Powered by <Sparkles className="w-3 h-3 text-violet-600 dark:text-violet-400" /> Google Gemini
          </span>
          {selectedAction && (
            <span className="flex items-center gap-1.5">
              <kbd className="orbit-kbd">⌘↵</kbd> to generate
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
