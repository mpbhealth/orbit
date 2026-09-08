"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRightLeft,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Send,
  Copy,
  Check,
  X,
  Loader2,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Users,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSupabaseClient, useUser } from "@/providers/supabase-provider";
import { format, formatDistanceToNow } from "date-fns";

// ============================================================================
// TYPES
// ============================================================================

interface ShiftHandoffProps {
  workspaceId: string;
  stationId: string;
  onClose?: () => void;
}

interface HandoffItem {
  id: string;
  name: string;
  status: "completed" | "in_progress" | "blocked" | "pending";
  boardName: string;
  notes?: string;
  priority?: "high" | "medium" | "low";
}

interface HandoffReport {
  id: string;
  shiftStart: Date;
  shiftEnd: Date;
  completedItems: HandoffItem[];
  openItems: HandoffItem[];
  blockedItems: HandoffItem[];
  handoffNotes: string;
  generatedSummary?: string;
  sharedWith?: string[];
}

// ============================================================================
// COMPONENT
// ============================================================================

export function ShiftHandoff({ workspaceId, stationId, onClose }: ShiftHandoffProps) {
  const supabase = useSupabaseClient();
  const { user } = useUser();

  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [shiftStartTime, setShiftStartTime] = useState<Date | null>(null);
  
  // Handoff data
  const [completedItems, setCompletedItems] = useState<HandoffItem[]>([]);
  const [openItems, setOpenItems] = useState<HandoffItem[]>([]);
  const [blockedItems, setBlockedItems] = useState<HandoffItem[]>([]);
  const [handoffNotes, setHandoffNotes] = useState("");
  const [generatedSummary, setGeneratedSummary] = useState("");

  // UI State
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    completed: true,
    open: true,
    blocked: true,
    notes: true,
  });

  // Load shift data
  useEffect(() => {
    if (!user) return;
    loadShiftData();
  }, [user, workspaceId]);

  const loadShiftData = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // Check for active shift session
      const { data: session } = await supabase
        .from("station_sessions")
        .select("*")
        .eq("station_id", stationId)
        .eq("user_id", user.id)
        .is("ended_at", null)
        .single();

      if (session) {
        setShiftStartTime(new Date(session.started_at));
      } else {
        // Default to 8 hours ago or start of day
        const defaultStart = new Date();
        defaultStart.setHours(defaultStart.getHours() - 8);
        setShiftStartTime(defaultStart);
      }

      // Fetch items worked on during shift
      const shiftStart = session?.started_at || new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString();

      // Get items with activity during shift
      // Note: board_item_activity table may not be in generated types
      const { data: activityItems } = await (supabase as any)
        .from("board_item_activity")
        .select(`
          item_id,
          activity_type,
          created_at,
          item:board_items!inner (
            id,
            name,
            column_values,
            board:boards!inner (
              id,
              name,
              workspace_id
            )
          )
        `)
        .eq("user_id", user.id)
        .gte("created_at", shiftStart)
        .eq("board_items.boards.workspace_id", workspaceId);

      // Get currently assigned items
      const { data: assignedItems } = await supabase
        .from("board_items")
        .select(`
          id,
          name,
          column_values,
          board:boards!inner (
            id,
            name,
            workspace_id
          )
        `)
        .eq("assignee_id", user.id)
        .eq("boards.workspace_id", workspaceId)
        .is("deleted_at", null);

      // Categorize items
      const completed: HandoffItem[] = [];
      const open: HandoffItem[] = [];
      const blocked: HandoffItem[] = [];

      // Process activity items (completed during shift)
      const processedIds = new Set<string>();
      activityItems?.forEach((activity: any) => {
        if (processedIds.has(activity.item_id)) return;
        processedIds.add(activity.item_id);

        const item = activity.item;
        const status = item?.column_values?.status;

        if (status === "done" || status === "completed") {
          completed.push({
            id: item.id,
            name: item.name,
            status: "completed",
            boardName: item.board?.name || "Board",
          });
        }
      });

      // Process assigned items
      assignedItems?.forEach((item: any) => {
        if (processedIds.has(item.id)) return;

        const status = item.column_values?.status;
        const handoffItem: HandoffItem = {
          id: item.id,
          name: item.name,
          status: status === "blocked" ? "blocked" : "in_progress",
          boardName: item.board?.name || "Board",
        };

        if (status === "blocked") {
          blocked.push(handoffItem);
        } else if (status !== "done" && status !== "completed") {
          open.push(handoffItem);
        }
      });

      setCompletedItems(completed);
      setOpenItems(open);
      setBlockedItems(blocked);
    } catch (error) {
      console.error("Failed to load shift data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Generate AI summary
  const generateSummary = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "shift-handoff",
          prompt: `Generate a professional shift handoff summary:

Completed (${completedItems.length}):
${completedItems.map(i => `- ${i.name}`).join("\n") || "None"}

Still Open (${openItems.length}):
${openItems.map(i => `- ${i.name}`).join("\n") || "None"}

Blocked (${blockedItems.length}):
${blockedItems.map(i => `- ${i.name}`).join("\n") || "None"}

Additional Notes: ${handoffNotes || "None"}

Create a concise 3-4 sentence summary for the next shift.`,
          workspaceId,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setGeneratedSummary(data.result);
      }
    } catch (error) {
      console.error("Failed to generate summary:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  // Copy report to clipboard
  const copyReport = useCallback(() => {
    const report = generateTextReport();
    navigator.clipboard.writeText(report);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  }, [completedItems, openItems, blockedItems, handoffNotes, generatedSummary]);

  const generateTextReport = (): string => {
    const now = new Date();
    let report = `## Shift Handoff Report\n`;
    report += `**Date:** ${format(now, "MMMM d, yyyy")}\n`;
    report += `**Shift:** ${shiftStartTime ? format(shiftStartTime, "h:mm a") : "N/A"} - ${format(now, "h:mm a")}\n\n`;

    if (generatedSummary) {
      report += `### Summary\n${generatedSummary}\n\n`;
    }

    report += `### Completed (${completedItems.length})\n`;
    completedItems.forEach(item => {
      report += `- ✓ ${item.name} (${item.boardName})\n`;
    });
    report += "\n";

    report += `### Still Open (${openItems.length})\n`;
    openItems.forEach(item => {
      report += `- ○ ${item.name} (${item.boardName})\n`;
    });
    report += "\n";

    if (blockedItems.length > 0) {
      report += `### Blocked (${blockedItems.length}) ⚠️\n`;
      blockedItems.forEach(item => {
        report += `- ⛔ ${item.name} (${item.boardName})\n`;
      });
      report += "\n";
    }

    if (handoffNotes) {
      report += `### Notes\n${handoffNotes}\n`;
    }

    return report;
  };

  // End shift and save handoff
  const endShift = async () => {
    if (!user) return;

    try {
      // End the session
      await supabase
        .from("station_sessions")
        .update({ ended_at: new Date().toISOString() })
        .eq("station_id", stationId)
        .eq("user_id", user.id)
        .is("ended_at", null);

      // Save handoff as ritual completion
      // Note: ritual_completions table may not be in generated types
      await (supabase as any).from("ritual_completions").insert({
        ritual_id: null, // Could link to a "shift_end" ritual
        user_id: user.id,
        completed_items: completedItems.map(i => i.id),
        notes: generateTextReport(),
        completed_at: new Date().toISOString(),
      });

      onClose?.();
    } catch (error) {
      console.error("Failed to end shift:", error);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="orbit-panel-elevated max-w-2xl mx-auto overflow-hidden">
      {/* Header */}
      <div className="relative">
        <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/40 to-transparent" />
        
        <div className="flex items-center justify-between px-6 py-4 border-b border-border/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-rose-500/20 border border-amber-500/30 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Shift Handoff</h2>
              <p className="text-sm text-muted-foreground">
                {shiftStartTime && (
                  <>
                    Started {formatDistanceToNow(shiftStartTime, { addSuffix: true })}
                  </>
                )}
              </p>
            </div>
          </div>
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto orbit-scrollbar">
        {/* Completed Section */}
        <CollapsibleSection
          title="Completed This Shift"
          icon={CheckCircle2}
          iconColor="text-emerald-600 dark:text-emerald-400"
          count={completedItems.length}
          isExpanded={expandedSections.completed}
          onToggle={() => toggleSection("completed")}
        >
          {completedItems.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">No completed items</p>
          ) : (
            <ul className="space-y-2">
              {completedItems.map(item => (
                <li key={item.id} className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-foreground">{item.name}</span>
                  <span className="text-muted-foreground text-xs">({item.boardName})</span>
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Open Items Section */}
        <CollapsibleSection
          title="Still Open"
          icon={Clock}
          iconColor="text-cyan-700 dark:text-cyan-400"
          count={openItems.length}
          isExpanded={expandedSections.open}
          onToggle={() => toggleSection("open")}
        >
          {openItems.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">All caught up!</p>
          ) : (
            <ul className="space-y-2">
              {openItems.map(item => (
                <li key={item.id} className="flex items-center gap-2 text-sm">
                  <Clock className="w-4 h-4 text-cyan-700 dark:text-cyan-400 shrink-0" />
                  <span className="text-foreground">{item.name}</span>
                  <span className="text-muted-foreground text-xs">({item.boardName})</span>
                </li>
              ))}
            </ul>
          )}
        </CollapsibleSection>

        {/* Blocked Items Section */}
        {blockedItems.length > 0 && (
          <CollapsibleSection
            title="Blocked"
            icon={AlertTriangle}
            iconColor="text-rose-600 dark:text-rose-400"
            count={blockedItems.length}
            isExpanded={expandedSections.blocked}
            onToggle={() => toggleSection("blocked")}
            accent="rose"
          >
            <ul className="space-y-2">
              {blockedItems.map(item => (
                <li key={item.id} className="flex items-center gap-2 text-sm">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span className="text-foreground">{item.name}</span>
                  <span className="text-muted-foreground text-xs">({item.boardName})</span>
                </li>
              ))}
            </ul>
          </CollapsibleSection>
        )}

        {/* Handoff Notes */}
        <CollapsibleSection
          title="Handoff Notes"
          icon={MessageSquare}
          iconColor="text-violet-600 dark:text-violet-400"
          isExpanded={expandedSections.notes}
          onToggle={() => toggleSection("notes")}
        >
          <Textarea
            value={handoffNotes}
            onChange={(e) => setHandoffNotes(e.target.value)}
            placeholder="Any important notes for the next shift? Context, gotchas, follow-ups needed..."
            className="min-h-[100px] resize-none"
          />
        </CollapsibleSection>

        {/* AI Summary */}
        <div className="bg-muted/30 rounded-xl p-4 border border-border/50">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span className="text-sm font-medium text-foreground">AI Summary</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={generateSummary}
              disabled={isGenerating}
              className="text-xs"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3 mr-1" />
                  Generate
                </>
              )}
            </Button>
          </div>
          
          {generatedSummary ? (
            <p className="text-sm text-foreground leading-relaxed">
              {generatedSummary}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground italic">
              Click generate to create an AI summary of your shift
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-border/50 bg-muted/30 flex items-center justify-between">
        <Button
          variant="outline"
          onClick={copyReport}
          className="gap-2"
        >
          {isCopied ? (
            <>
              <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              Copy Report
            </>
          )}
        </Button>

        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={endShift} className="gap-2 bg-amber-500 hover:bg-amber-600">
            <Send className="w-4 h-4" />
            End Shift & Handoff
          </Button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// COLLAPSIBLE SECTION
// ============================================================================

function CollapsibleSection({
  title,
  icon: Icon,
  iconColor,
  count,
  isExpanded,
  onToggle,
  accent,
  children,
}: {
  title: string;
  icon: React.ElementType;
  iconColor: string;
  count?: number;
  isExpanded: boolean;
  onToggle: () => void;
  accent?: "rose" | "amber";
  children: React.ReactNode;
}) {
  return (
    <div className={cn(
      "rounded-xl border",
      accent === "rose" ? "border-rose-500/30 bg-rose-500/5" : "border-border/50"
    )}>
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-muted/50 transition-colors rounded-t-xl"
      >
        <div className="flex items-center gap-2">
          <Icon className={cn("w-4 h-4", iconColor)} />
          <span className="text-sm font-medium text-foreground">{title}</span>
          {count !== undefined && (
            <span className={cn(
              "px-1.5 py-0.5 rounded text-xs font-bold",
              accent === "rose" 
                ? "bg-rose-500/20 text-rose-600 dark:text-rose-400" 
                : "bg-muted text-muted-foreground"
            )}>
              {count}
            </span>
          )}
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        )}
      </button>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

