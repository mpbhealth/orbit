"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Zap, MoreVertical, Trash2, Pencil, Play, Pause, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { RuleBuilder } from "@/components/automations/rule-builder";
import { RunHistory } from "@/components/automations/run-history";
import { updateAutomationAction, deleteAutomationAction } from "@/lib/actions/automations";
import { parseTrigger, parseActions } from "@/lib/automations/types";
import { formatDate } from "@/lib/utils/dates";
import type { AutomationRule, Board, Profile, BoardColumn, BoardGroup } from "@/types/database.types";

interface AutomationsClientProps {
  automations: AutomationRule[];
  boards: Board[];
  members: Profile[];
  workspaceId: string;
  canManage: boolean;
}

const TRIGGER_LABELS: Record<string, string> = {
  item_created: "Item Created",
  status_change: "Status Changed",
  assignee_changed: "Assignee Changed",
  due_approaching: "Due Date Approaching",
};

export function AutomationsClient({
  automations,
  boards,
  members,
  workspaceId,
  canManage,
}: AutomationsClientProps) {
  const router = useRouter();
  const [ruleBuilderOpen, setRuleBuilderOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const [historyRule, setHistoryRule] = useState<AutomationRule | null>(null);
  const [selectedBoardId, setSelectedBoardId] = useState<string | undefined>();

  // For now, use empty arrays for columns/groups since we're at workspace level
  const columns: BoardColumn[] = [];
  const groups: BoardGroup[] = [];

  const handleToggleEnabled = async (rule: AutomationRule) => {
    await updateAutomationAction(rule.id, { is_enabled: !rule.is_enabled });
    router.refresh();
  };

  const handleDelete = async (rule: AutomationRule) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${rule.name}"? This action cannot be undone.`
    );
    if (confirmed) {
      await deleteAutomationAction(rule.id);
      router.refresh();
    }
  };

  const handleEdit = (rule: AutomationRule) => {
    setEditingRule(rule);
    setRuleBuilderOpen(true);
  };

  const handleCreate = () => {
    setEditingRule(null);
    setRuleBuilderOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Automations</h2>
          <p className="text-muted-foreground text-sm">
            Automate repetitive tasks with triggers and actions
          </p>
        </div>
        {canManage && (
          <Button onClick={handleCreate}>
            <Plus className="h-4 w-4 mr-2" />
            Create Automation
          </Button>
        )}
      </div>

      {automations.length === 0 ? (
        <EmptyState
          icon={<Zap />}
          title="No automations yet"
          description={
            canManage
              ? "Create your first automation to save time on repetitive tasks. Same idea as monday.com automations."
              : "No automations have been created for this workspace yet."
          }
          learnHref="/learn/automations.builder"
          action={
            canManage
              ? {
                  label: "Create Automation",
                  onClick: handleCreate,
                }
              : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {automations.map((rule) => {
            const trigger = parseTrigger(rule.trigger);
            const actions = parseActions(rule.actions);
            const board = boards.find((b) => b.id === rule.board_id);

            return (
              <Card key={rule.id} className="group">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${rule.is_enabled ? "bg-primary/10" : "bg-muted"}`}>
                        <Zap className={`h-5 w-5 ${rule.is_enabled ? "text-primary" : "text-muted-foreground"}`} />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-base flex items-center gap-2">
                          {rule.name}
                          {!rule.is_enabled && (
                            <Badge variant="secondary" className="text-xs">
                              Disabled
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {board ? board.name : "All boards"} • Created {formatDate(rule.created_at)}
                        </CardDescription>
                      </div>
                    </div>
                    {canManage && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-0 group-hover:opacity-100"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleEdit(rule)}>
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setHistoryRule(rule)}>
                            <History className="h-4 w-4 mr-2" />
                            Run History
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleToggleEnabled(rule)}>
                            {rule.is_enabled ? (
                              <>
                                <Pause className="h-4 w-4 mr-2" />
                                Disable
                              </>
                            ) : (
                              <>
                                <Play className="h-4 w-4 mr-2" />
                                Enable
                              </>
                            )}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => handleDelete(rule)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        When
                      </Badge>
                      <span className="text-muted-foreground">
                        {TRIGGER_LABELS[trigger.type] || trigger.type}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        Then
                      </Badge>
                      <span className="text-muted-foreground">
                        {actions.length} action{actions.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <span className="text-sm text-muted-foreground">Enabled</span>
                      <Switch
                        checked={rule.is_enabled}
                        onCheckedChange={() => handleToggleEnabled(rule)}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <RuleBuilder
        open={ruleBuilderOpen}
        onOpenChange={setRuleBuilderOpen}
        workspaceId={workspaceId}
        boardId={selectedBoardId}
        columns={columns}
        groups={groups}
        members={members.map((m) => ({ id: m.id, full_name: m.full_name }))}
        existingRule={editingRule}
        onSaved={() => {
          setRuleBuilderOpen(false);
          setEditingRule(null);
          router.refresh();
        }}
      />

      {/* Run History Dialog */}
      <Dialog open={!!historyRule} onOpenChange={(open) => !open && setHistoryRule(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Run History: {historyRule?.name}</DialogTitle>
          </DialogHeader>
          {historyRule && <RunHistory ruleId={historyRule.id} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

