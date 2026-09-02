"use client";

import { useState } from "react";
import {
  Zap,
  Plus,
  Play,
  Pause,
  Trash2,
  Edit2,
  History,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  LayoutGrid,
  AlertCircle,
  Sparkles,
  ChevronDown,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useSupabaseClient } from "@/providers/supabase-provider";
import { useToast } from "@/lib/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface AutomationRule {
  id: string;
  workspace_id: string;
  board_id: string | null;
  name: string;
  is_enabled: boolean;
  trigger: any;
  conditions: any;
  actions: any;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface AutomationRun {
  id: string;
  rule_id: string;
  item_id: string | null;
  status: "pending" | "running" | "success" | "failed";
  started_at: string;
  finished_at: string | null;
  error: any;
  created_at: string;
}

interface Board {
  id: string;
  name: string;
}

interface AutomationsContentProps {
  workspaceId: string;
  userId: string;
  initialData: {
    rules: AutomationRule[];
    runs: AutomationRun[];
    boards: Board[];
  };
}

const TRIGGER_LABELS: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  status_change: { label: "Status Changed", icon: ArrowRight, color: "blue" },
  item_created: { label: "Item Created", icon: Plus, color: "emerald" },
  due_approaching: { label: "Due Date Approaching", icon: Clock, color: "amber" },
  assignee_changed: { label: "Assignee Changed", icon: Settings, color: "purple" },
  message_mention: { label: "Mentioned in Message", icon: Zap, color: "rose" },
};

const ACTION_LABELS: Record<string, string> = {
  assign_user: "Assign User",
  set_due_date: "Set Due Date",
  post_comment: "Post Comment",
  notify: "Send Notification",
  move_group: "Move to Group",
  set_column: "Set Column Value",
  create_subitem: "Create Subitem",
  send_message: "Send Message",
};

export function AutomationsContent({ workspaceId, userId, initialData }: AutomationsContentProps) {
  const supabase = useSupabaseClient();
  const { toast } = useToast();
  
  const [rules, setRules] = useState(initialData.rules);
  const [runs] = useState(initialData.runs);
  const [activeTab, setActiveTab] = useState<"rules" | "history">("rules");
  const [isCreating, setIsCreating] = useState(false);

  const toggleRule = async (ruleId: string, enabled: boolean) => {
    const { error } = await supabase
      .from("automation_rules")
      .update({ is_enabled: enabled })
      .eq("id", ruleId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update automation",
        variant: "destructive",
      });
    } else {
      setRules((prev) =>
        prev.map((r) => (r.id === ruleId ? { ...r, is_enabled: enabled } : r))
      );
      toast({
        title: enabled ? "Automation enabled" : "Automation paused",
        description: `The automation has been ${enabled ? "enabled" : "paused"}`,
      });
    }
  };

  const deleteRule = async (ruleId: string) => {
    const { error } = await supabase
      .from("automation_rules")
      .delete()
      .eq("id", ruleId);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to delete automation",
        variant: "destructive",
      });
    } else {
      setRules((prev) => prev.filter((r) => r.id !== ruleId));
      toast({
        title: "Automation deleted",
        description: "The automation has been removed",
      });
    }
  };

  const getRuleRuns = (ruleId: string) => {
    return runs.filter((r) => r.rule_id === ruleId);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b bg-card/50 px-6 py-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-500/10">
              <Zap className="w-6 h-6 text-purple-500" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold">Automations</h1>
              <p className="text-muted-foreground">
                Automate workflows with rules and triggers
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => {
                // Open AI automation builder
                toast({
                  title: "AI Automation Builder",
                  description: "Open the AI Copilot (⌥⌘K) and select 'Create Automation' to describe your rule in plain English.",
                });
              }}
            >
              <Sparkles className="w-4 h-4" />
              Create with AI
            </Button>
            <Dialog open={isCreating} onOpenChange={setIsCreating}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  New Automation
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Create Automation</DialogTitle>
                  <DialogDescription>
                    Set up a new automation rule with triggers and actions
                  </DialogDescription>
                </DialogHeader>
                <AutomationBuilder
                  boards={initialData.boards}
                  workspaceId={workspaceId}
                  userId={userId}
                  onCancel={() => setIsCreating(false)}
                  onSave={(rule) => {
                    setRules((prev) => [rule, ...prev]);
                    setIsCreating(false);
                    toast({
                      title: "Automation created",
                      description: "Your automation is now active",
                    });
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mt-4 -mb-6">
          <button
            onClick={() => setActiveTab("rules")}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors",
              activeTab === "rules"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Rules
              <Badge variant="secondary" className="h-5">
                {rules.length}
              </Badge>
            </div>
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors",
              activeTab === "history"
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            <div className="flex items-center gap-2">
              <History className="w-4 h-4" />
              Run History
            </div>
          </button>
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-6">
          {activeTab === "rules" && (
            <div className="space-y-4 max-w-4xl">
              {rules.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <Zap className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="font-medium text-lg">No automations yet</p>
                  <p className="text-sm mb-4">
                    Create your first automation to automate repetitive tasks
                  </p>
                  <Button onClick={() => setIsCreating(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Create Automation
                  </Button>
                </div>
              ) : (
                rules.map((rule) => {
                  const trigger = rule.trigger as any;
                  const triggerInfo = TRIGGER_LABELS[trigger?.type] || {
                    label: "Unknown",
                    icon: Zap,
                    color: "gray",
                  };
                  const TriggerIcon = triggerInfo.icon;
                  const ruleRuns = getRuleRuns(rule.id);
                  const lastRun = ruleRuns[0];

                  return (
                    <Card key={rule.id} className={cn(!rule.is_enabled && "opacity-60")}>
                      <CardContent className="pt-6">
                        <div className="flex items-start gap-4">
                          <div
                            className={cn(
                              "p-2 rounded-lg",
                              `bg-${triggerInfo.color}-500/10 text-${triggerInfo.color}-500`
                            )}
                          >
                            <TriggerIcon className="w-5 h-5" />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h3 className="font-semibold">{rule.name}</h3>
                              {!rule.is_enabled && (
                                <Badge variant="secondary">Paused</Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span className="font-medium">{triggerInfo.label}</span>
                              <ArrowRight className="w-3 h-3" />
                              <span>
                                {(rule.actions as any[])?.length || 0} action
                                {(rule.actions as any[])?.length !== 1 ? "s" : ""}
                              </span>
                            </div>

                            {rule.board_id && (
                              <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                                <LayoutGrid className="w-3 h-3" />
                                {initialData.boards.find((b) => b.id === rule.board_id)?.name ||
                                  "Unknown board"}
                              </div>
                            )}

                            {lastRun && (
                              <div className="flex items-center gap-2 mt-3 text-xs">
                                <span className="text-muted-foreground">Last run:</span>
                                {lastRun.status === "success" && (
                                  <Badge variant="secondary" className="gap-1 h-5">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                                    Success
                                  </Badge>
                                )}
                                {lastRun.status === "failed" && (
                                  <Badge variant="destructive" className="gap-1 h-5">
                                    <XCircle className="w-3 h-3" />
                                    Failed
                                  </Badge>
                                )}
                                <span className="text-muted-foreground">
                                  {formatDistanceToNow(new Date(lastRun.created_at), {
                                    addSuffix: true,
                                  })}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <Switch
                              checked={rule.is_enabled}
                              onCheckedChange={(checked) => toggleRule(rule.id, checked)}
                            />
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => deleteRule(rule.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {activeTab === "history" && (
            <div className="space-y-2 max-w-4xl">
              {runs.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground">
                  <History className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="font-medium">No runs yet</p>
                  <p className="text-sm">
                    Automation runs will appear here when triggered
                  </p>
                </div>
              ) : (
                runs.map((run) => {
                  const rule = rules.find((r) => r.id === run.rule_id);

                  return (
                    <div
                      key={run.id}
                      className="flex items-center gap-4 p-4 rounded-lg border bg-card"
                    >
                      <div
                        className={cn(
                          "w-2 h-2 rounded-full",
                          run.status === "success" && "bg-emerald-500",
                          run.status === "failed" && "bg-red-500",
                          run.status === "running" && "bg-amber-500 animate-pulse",
                          run.status === "pending" && "bg-muted-foreground"
                        )}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm">
                          {rule?.name || "Unknown automation"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(run.created_at), {
                            addSuffix: true,
                          })}
                        </div>
                      </div>

                      <Badge
                        variant={
                          run.status === "success"
                            ? "secondary"
                            : run.status === "failed"
                            ? "destructive"
                            : "outline"
                        }
                        className="capitalize"
                      >
                        {run.status}
                      </Badge>

                      {run.error && (
                        <div className="text-xs text-destructive max-w-xs truncate">
                          {(run.error as any).message}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

// Simple Automation Builder component
function AutomationBuilder({
  boards,
  workspaceId,
  userId,
  onSave,
  onCancel,
}: {
  boards: Board[];
  workspaceId: string;
  userId: string;
  onSave: (rule: AutomationRule) => void;
  onCancel: () => void;
}) {
  const supabase = useSupabaseClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [boardId, setBoardId] = useState<string>("");
  const [triggerType, setTriggerType] = useState<string>("status_change");
  const [actionType, setActionType] = useState<string>("notify");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast({
        title: "Error",
        description: "Please enter a name for the automation",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    const { data, error } = await supabase
      .from("automation_rules")
      .insert({
        workspace_id: workspaceId,
        board_id: boardId || null,
        name: name.trim(),
        is_enabled: true,
        trigger: { type: triggerType, config: {} },
        conditions: [],
        actions: [{ type: actionType, config: {} }],
        created_by: userId,
      })
      .select("*")
      .single();

    setIsLoading(false);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to create automation",
        variant: "destructive",
      });
    } else if (data) {
      onSave(data as AutomationRule);
    }
  };

  return (
    <div className="space-y-4 py-4">
      <div>
        <label className="text-sm font-medium">Name</label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g., Notify on status change"
          className="w-full mt-1 px-3 py-2 rounded-md border bg-background"
        />
      </div>

      <div>
        <label className="text-sm font-medium">Board (optional)</label>
        <select
          value={boardId}
          onChange={(e) => setBoardId(e.target.value)}
          className="w-full mt-1 px-3 py-2 rounded-md border bg-background"
        >
          <option value="">All boards</option>
          {boards.map((board) => (
            <option key={board.id} value={board.id}>
              {board.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-sm font-medium">When...</label>
        <select
          value={triggerType}
          onChange={(e) => setTriggerType(e.target.value)}
          className="w-full mt-1 px-3 py-2 rounded-md border bg-background"
        >
          <option value="status_change">Status is changed</option>
          <option value="item_created">New item is created</option>
          <option value="due_approaching">Due date is approaching</option>
          <option value="assignee_changed">Assignee is changed</option>
        </select>
      </div>

      <div>
        <label className="text-sm font-medium">Then...</label>
        <select
          value={actionType}
          onChange={(e) => setActionType(e.target.value)}
          className="w-full mt-1 px-3 py-2 rounded-md border bg-background"
        >
          <option value="notify">Send notification</option>
          <option value="assign_user">Assign user</option>
          <option value="set_due_date">Set due date</option>
          <option value="post_comment">Post comment</option>
          <option value="move_group">Move to group</option>
          <option value="send_message">Send message to channel</option>
        </select>
      </div>

      <div className="pt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={isLoading}>
          {isLoading ? "Creating..." : "Create Automation"}
        </Button>
      </div>
    </div>
  );
}

