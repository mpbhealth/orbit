"use client";

import { useState } from "react";
import { X, Trash2, UserPlus, Calendar, FolderOpen, Loader2, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateItem, deleteItem, updateCell } from "@/lib/actions/items";
import { cn } from "@/lib/utils/cn";
import type { Profile, BoardGroup, BoardColumn } from "@/types/database.types";
import type { StatusOption } from "@/types/app.types";

interface BulkActionToolbarProps {
  selectedIds: Set<string>;
  onClearSelection: () => void;
  members: Profile[];
  groups: BoardGroup[];
  columns?: BoardColumn[];
  defaultGroupId?: string;
  onActionComplete: () => void;
}

export function BulkActionToolbar({
  selectedIds,
  onClearSelection,
  members,
  groups,
  columns = [],
  onActionComplete,
}: BulkActionToolbarProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [action, setAction] = useState<string | null>(null);
  
  // Action dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [groupId, setGroupId] = useState<string>("");
  const [statusColumnId, setStatusColumnId] = useState<string>("");
  const [statusOptionId, setStatusOptionId] = useState<string>("");

  const count = selectedIds.size;
  const statusColumns = columns.filter(
    (column) => column.type === "status" || column.type === "dropdown"
  );
  const activeStatusColumn =
    statusColumns.find((column) => column.id === statusColumnId) ?? statusColumns[0];
  const statusOptions =
    activeStatusColumn &&
    activeStatusColumn.config &&
    typeof activeStatusColumn.config === "object" &&
    !Array.isArray(activeStatusColumn.config)
      ? ((activeStatusColumn.config as { options?: StatusOption[] }).options ?? [])
      : [];

  if (count === 0) return null;

  const handleBulkDelete = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${count} item${count > 1 ? "s" : ""}?`
    );
    if (!confirmed) return;

    setIsLoading(true);
    const ids = Array.from(selectedIds);
    
    for (const id of ids) {
      await deleteItem(id);
    }

    setIsLoading(false);
    onClearSelection();
    onActionComplete();
  };

  const handleBulkAssign = async () => {
    if (!assigneeId) return;

    setIsLoading(true);
    const ids = Array.from(selectedIds);
    
    for (const id of ids) {
      await updateItem(id, {
        assignee_id: assigneeId === "unassign" ? null : assigneeId,
      });
    }

    setIsLoading(false);
    setDialogOpen(false);
    setAssigneeId("");
    onClearSelection();
    onActionComplete();
  };

  const handleBulkSetDueDate = async () => {
    if (!dueDate) return;

    setIsLoading(true);
    const ids = Array.from(selectedIds);
    
    for (const id of ids) {
      await updateItem(id, {
        due_date: dueDate === "clear" ? null : dueDate,
      });
    }

    setIsLoading(false);
    setDialogOpen(false);
    setDueDate("");
    onClearSelection();
    onActionComplete();
  };

  const handleBulkMove = async () => {
    if (!groupId) return;

    setIsLoading(true);
    const ids = Array.from(selectedIds);
    
    for (const id of ids) {
      await updateItem(id, { group_id: groupId });
    }

    setIsLoading(false);
    setDialogOpen(false);
    setGroupId("");
    onClearSelection();
    onActionComplete();
  };

  const handleBulkStatus = async () => {
    const columnId = activeStatusColumn?.id;
    if (!columnId || !statusOptionId) return;
    setIsLoading(true);
    for (const id of Array.from(selectedIds)) {
      await updateCell(id, columnId, { optionId: statusOptionId });
    }
    setIsLoading(false);
    setDialogOpen(false);
    setStatusOptionId("");
    onClearSelection();
    onActionComplete();
  };

  const openActionDialog = (actionType: string) => {
    setAction(actionType);
    setDialogOpen(true);
  };

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
        <div className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg shadow-xl">
          <span className="text-sm font-medium">
            {count} item{count > 1 ? "s" : ""} selected
          </span>

          <div className="h-4 w-px bg-primary-foreground/30 mx-2" />

          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
            onClick={() => openActionDialog("assign")}
            disabled={isLoading}
          >
            <UserPlus className="h-4 w-4 mr-1.5" />
            Assign
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
            onClick={() => openActionDialog("due-date")}
            disabled={isLoading}
          >
            <Calendar className="h-4 w-4 mr-1.5" />
            Set Due Date
          </Button>

          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
            onClick={() => openActionDialog("move")}
            disabled={isLoading}
          >
            <FolderOpen className="h-4 w-4 mr-1.5" />
            Move
          </Button>

          {statusColumns.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
              onClick={() => openActionDialog("status")}
              disabled={isLoading}
            >
              <Tag className="h-4 w-4 mr-1.5" />
              Set status
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
            onClick={handleBulkDelete}
            disabled={isLoading}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4 mr-1.5" />
            )}
            Delete
          </Button>

          <div className="h-4 w-px bg-primary-foreground/30 mx-2" />

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
            onClick={onClearSelection}
            disabled={isLoading}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Action Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === "assign" && "Assign Items"}
              {action === "due-date" && "Set Due Date"}
              {action === "move" && "Move to Group"}
              {action === "status" && "Set status"}
            </DialogTitle>
            <DialogDescription>
              This action will apply to {count} selected item
              {count > 1 ? "s" : ""}.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            {action === "assign" && (
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select assignee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassign">Unassign</SelectItem>
                  {members.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      {member.full_name || "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {action === "due-date" && (
              <div className="space-y-3">
                <Input
                  type="date"
                  value={dueDate === "clear" ? "" : dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDueDate("clear")}
                  className={cn(dueDate === "clear" && "ring-2 ring-primary")}
                >
                  Clear due date
                </Button>
              </div>
            )}

            {action === "status" && (
              <div className="space-y-3">
                {statusColumns.length > 1 && (
                  <Select
                    value={activeStatusColumn?.id}
                    onValueChange={(value) => {
                      setStatusColumnId(value);
                      setStatusOptionId("");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Column" />
                    </SelectTrigger>
                    <SelectContent>
                      {statusColumns.map((column) => (
                        <SelectItem key={column.id} value={column.id}>
                          {column.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <Select value={statusOptionId} onValueChange={setStatusOptionId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {action === "move" && (
              <Select value={groupId} onValueChange={setGroupId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select group" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: group.color || "#6b7280" }}
                        />
                        {group.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (action === "assign") handleBulkAssign();
                if (action === "due-date") handleBulkSetDueDate();
                if (action === "move") handleBulkMove();
                if (action === "status") handleBulkStatus();
              }}
              disabled={
                isLoading ||
                (action === "assign" && !assigneeId) ||
                (action === "due-date" && !dueDate) ||
                (action === "move" && !groupId) ||
                (action === "status" && !statusOptionId)
              }
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Apply"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}




