"use client";

import { useState, useRef, useEffect } from "react";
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
  Send,
  Loader2,
  Copy,
  Check,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useWorkspace } from "@/providers/workspace-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/lib/hooks/use-toast";

interface AICopilotPanelProps {
  onClose: () => void;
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
  color: string;
}

const aiActions: AIActionConfig[] = [
  {
    id: "summarize",
    icon: FileText,
    label: "Summarize Thread",
    description: "Get a summary of item comments & activity",
    color: "blue",
  },
  {
    id: "daily-digest",
    icon: Calendar,
    label: "Daily Digest",
    description: "Generate a digest of today's activity",
    color: "emerald",
  },
  {
    id: "generate-tasks",
    icon: Wand2,
    label: "Generate Tasks",
    description: "Create tasks from text or messages",
    color: "purple",
  },
  {
    id: "risk-radar",
    icon: AlertTriangle,
    label: "Risk Radar",
    description: "Identify blockers and overdue clusters",
    color: "amber",
  },
  {
    id: "automation-from-english",
    icon: Zap,
    label: "Create Automation",
    description: "Describe a rule in plain English",
    color: "rose",
  },
  {
    id: "rewrite",
    icon: MessageSquare,
    label: "Rewrite / Reply",
    description: "Generate professional responses",
    color: "teal",
  },
];

export function AICopilotPanel({ onClose }: AICopilotPanelProps) {
  const { currentWorkspace } = useWorkspace();
  const { toast } = useToast();
  
  const [selectedAction, setSelectedAction] = useState<AIAction | null>(null);
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  return (
    <div className={cn(
      "w-[480px] max-h-[600px] rounded-2xl overflow-hidden flex flex-col",
      "bg-background/95 dark:bg-background/90",
      "backdrop-blur-xl backdrop-saturate-150",
      "border border-border/50 dark:border-white/10",
      "shadow-2xl shadow-black/20",
    )}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2 text-sm font-medium">
          <div className="relative">
            <Sparkles className="w-4 h-4 text-rose-500" />
            <div className="absolute inset-0 animate-pulse">
              <Sparkles className="w-4 h-4 text-rose-500 blur-sm" />
            </div>
          </div>
          <span>AI Copilot</span>
          {selectedAction && (
            <>
              <ChevronRight className="w-3 h-3 text-muted-foreground" />
              <span className="text-muted-foreground">
                {aiActions.find(a => a.id === selectedAction)?.label}
              </span>
            </>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-accent transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto">
        <AnimatePresence mode="wait">
          {!selectedAction ? (
            <motion.div
              key="actions"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, x: -20 }}
              className="p-4 grid grid-cols-2 gap-2"
            >
              {aiActions.map((action) => (
                <motion.button
                  key={action.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedAction(action.id)}
                  className={cn(
                    "flex flex-col gap-2 p-4 rounded-xl text-left",
                    "border border-border/50 hover:border-border",
                    "bg-accent/30 hover:bg-accent/50 transition-all",
                    "group"
                  )}
                >
                  <action.icon className={cn(
                    "w-5 h-5 transition-colors",
                    action.color === "blue" && "text-blue-500 group-hover:text-blue-400",
                    action.color === "emerald" && "text-emerald-500 group-hover:text-emerald-400",
                    action.color === "purple" && "text-purple-500 group-hover:text-purple-400",
                    action.color === "amber" && "text-amber-500 group-hover:text-amber-400",
                    action.color === "rose" && "text-rose-500 group-hover:text-rose-400",
                    action.color === "teal" && "text-teal-500 group-hover:text-teal-400",
                  )} />
                  <div>
                    <div className="font-medium text-sm">{action.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {action.description}
                    </div>
                  </div>
                </motion.button>
              ))}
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
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                ← Back to actions
              </button>

              <div className="space-y-3">
                <Textarea
                  ref={textareaRef}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={getPlaceholder()}
                  className="min-h-[100px] resize-none bg-accent/30 border-border/50"
                />

                <Button
                  onClick={handleGenerate}
                  disabled={!prompt.trim() || isGenerating}
                  className="w-full gap-2"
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
                </Button>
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
                        Result
                      </span>
                      <button
                        onClick={handleCopy}
                        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3 h-3" />
                            Copied!
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                    <div className="p-4 rounded-lg bg-accent/50 border border-border/50">
                      <pre className="whitespace-pre-wrap text-sm font-mono">
                        {result}
                      </pre>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="px-4 py-2 border-t border-border/50 bg-muted/30">
        <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            Powered by <Sparkles className="w-3 h-3 text-rose-500" /> Google Gemini
          </span>
          {selectedAction && (
            <span>
              <kbd className="px-1.5 py-0.5 bg-background rounded border text-[10px]">⌘↵</kbd> to generate
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

