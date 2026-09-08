"use client";

import { useState, useCallback } from "react";
import {
  Megaphone,
  Plus,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Pencil,
  Copy,
  Archive,
  Trash2,
  Send,
  Clock,
  Users,
  CheckCircle,
  AlertTriangle,
  AlertOctagon,
  PartyPopper,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils/cn";
import { Broadcast, BroadcastPriority, BroadcastStatus } from "@/types/station.types";
import { CreateBroadcastDialog } from "./create-broadcast-dialog";
import {
  deleteBroadcast,
  archiveBroadcast,
  publishBroadcast,
  duplicateBroadcast,
} from "@/lib/actions/station";
import { formatDistanceToNow } from "date-fns";

interface BroadcastManagerProps {
  workspaceId: string;
  broadcasts: Broadcast[];
  onBroadcastsChange?: () => void;
}

const priorityConfig: Record<
  BroadcastPriority,
  { icon: React.ElementType; color: string; bgColor: string }
> = {
  info: { icon: Megaphone, color: "text-cyan-700 dark:text-cyan-400", bgColor: "bg-cyan-500/10" },
  warning: { icon: AlertTriangle, color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-500/10" },
  critical: { icon: AlertOctagon, color: "text-rose-600 dark:text-rose-400", bgColor: "bg-rose-500/10" },
  celebration: { icon: PartyPopper, color: "text-violet-600 dark:text-violet-400", bgColor: "bg-violet-500/10" },
};

const statusConfig: Record<
  BroadcastStatus,
  { label: string; color: string; bgColor: string }
> = {
  draft: { label: "Draft", color: "text-muted-foreground", bgColor: "bg-slate-500/10" },
  active: { label: "Active", color: "text-emerald-600 dark:text-emerald-400", bgColor: "bg-emerald-500/10" },
  expired: { label: "Expired", color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-500/10" },
  archived: { label: "Archived", color: "text-muted-foreground", bgColor: "bg-slate-500/10" },
};

export function BroadcastManager({
  workspaceId,
  broadcasts: initialBroadcasts,
  onBroadcastsChange,
}: BroadcastManagerProps) {
  const [broadcasts, setBroadcasts] = useState(initialBroadcasts);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingBroadcast, setEditingBroadcast] = useState<Broadcast | null>(null);

  // Filter broadcasts
  const filteredBroadcasts = broadcasts.filter((broadcast) => {
    const matchesSearch =
      searchQuery === "" ||
      broadcast.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      broadcast.body.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || broadcast.status === statusFilter;

    const matchesPriority =
      priorityFilter === "all" || broadcast.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const handleDelete = useCallback(async (broadcastId: string) => {
    const result = await deleteBroadcast(broadcastId);
    if (result.success) {
      setBroadcasts((prev) => prev.filter((b) => b.id !== broadcastId));
      onBroadcastsChange?.();
    }
  }, [onBroadcastsChange]);

  const handleArchive = useCallback(async (broadcastId: string) => {
    const result = await archiveBroadcast(broadcastId);
    if (result.success) {
      setBroadcasts((prev) =>
        prev.map((b) => (b.id === broadcastId ? { ...b, status: "archived" as BroadcastStatus } : b))
      );
      onBroadcastsChange?.();
    }
  }, [onBroadcastsChange]);

  const handlePublish = useCallback(async (broadcastId: string) => {
    const result = await publishBroadcast(broadcastId);
    if (result.success) {
      setBroadcasts((prev) =>
        prev.map((b) => (b.id === broadcastId ? { ...b, status: "active" as BroadcastStatus } : b))
      );
      onBroadcastsChange?.();
    }
  }, [onBroadcastsChange]);

  const handleDuplicate = useCallback(async (broadcastId: string) => {
    const result = await duplicateBroadcast(broadcastId);
    if (result.success && result.broadcast) {
      setBroadcasts((prev) => [result.broadcast!, ...prev]);
      onBroadcastsChange?.();
    }
  }, [onBroadcastsChange]);

  const handleCreateSuccess = useCallback((broadcast: Broadcast) => {
    if (editingBroadcast) {
      setBroadcasts((prev) =>
        prev.map((b) => (b.id === broadcast.id ? broadcast : b))
      );
    } else {
      setBroadcasts((prev) => [broadcast, ...prev]);
    }
    setEditingBroadcast(null);
    onBroadcastsChange?.();
  }, [editingBroadcast, onBroadcastsChange]);

  const stats = {
    total: broadcasts.length,
    active: broadcasts.filter((b) => b.status === "active").length,
    drafts: broadcasts.filter((b) => b.status === "draft").length,
    requiresAck: broadcasts.filter((b) => b.requires_acknowledgement && b.status === "active").length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Broadcasts</h2>
          <p className="text-muted-foreground">
            Send announcements and notices to squadron members
          </p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          New Broadcast
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border bg-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Megaphone className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-xs text-muted-foreground">Total Broadcasts</p>
            </div>
          </div>
        </div>
        <div className="p-4 rounded-xl border bg-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <Send className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.active}</p>
              <p className="text-xs text-muted-foreground">Active</p>
            </div>
          </div>
        </div>
        <div className="p-4 rounded-xl border bg-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.drafts}</p>
              <p className="text-xs text-muted-foreground">Drafts</p>
            </div>
          </div>
        </div>
        <div className="p-4 rounded-xl border bg-card">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-violet-500/10">
              <CheckCircle className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.requiresAck}</p>
              <p className="text-xs text-muted-foreground">Needs Acknowledgement</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search broadcasts..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="w-[150px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Priority</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="celebration">Celebration</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Broadcast List */}
      <div className="space-y-3">
        {filteredBroadcasts.length === 0 ? (
          <div className="text-center py-12 rounded-xl border border-dashed">
            <Megaphone className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-1">No broadcasts found</h3>
            <p className="text-muted-foreground mb-4">
              {broadcasts.length === 0
                ? "Create your first broadcast to notify squadron members"
                : "Try adjusting your filters"}
            </p>
            {broadcasts.length === 0 && (
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Broadcast
              </Button>
            )}
          </div>
        ) : (
          filteredBroadcasts.map((broadcast) => {
            const priority = priorityConfig[broadcast.priority];
            const status = statusConfig[broadcast.status];
            const PriorityIcon = priority.icon;

            return (
              <div
                key={broadcast.id}
                className={cn(
                  "p-4 rounded-xl border bg-card hover:bg-accent/50 transition-colors",
                  broadcast.status === "archived" && "opacity-60"
                )}
              >
                <div className="flex items-start gap-4">
                  {/* Priority Icon */}
                  <div className={cn("p-2 rounded-lg", priority.bgColor)}>
                    <PriorityIcon className={cn("h-5 w-5", priority.color)} />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h4 className="font-semibold">{broadcast.title}</h4>
                        <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                          {broadcast.body}
                        </p>
                      </div>

                      {/* Actions */}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => {
                              setEditingBroadcast(broadcast);
                              setIsCreateDialogOpen(true);
                            }}
                          >
                            <Pencil className="h-4 w-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDuplicate(broadcast.id)}>
                            <Copy className="h-4 w-4 mr-2" />
                            Duplicate
                          </DropdownMenuItem>
                          {broadcast.status === "draft" && (
                            <DropdownMenuItem onClick={() => handlePublish(broadcast.id)}>
                              <Send className="h-4 w-4 mr-2" />
                              Publish Now
                            </DropdownMenuItem>
                          )}
                          {broadcast.status === "active" && (
                            <DropdownMenuItem onClick={() => handleArchive(broadcast.id)}>
                              <Archive className="h-4 w-4 mr-2" />
                              Archive
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => handleDelete(broadcast.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Meta */}
                    <div className="flex items-center gap-3 mt-3 flex-wrap">
                      <Badge variant="outline" className={cn(status.bgColor, status.color)}>
                        {status.label}
                      </Badge>

                      {broadcast.target_roles && broadcast.target_roles.length > 0 && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Users className="h-3 w-3" />
                          {broadcast.target_roles.join(", ")}
                        </span>
                      )}

                      {broadcast.requires_acknowledgement && (
                        <span className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400">
                          <CheckCircle className="h-3 w-3" />
                          Requires acknowledgement
                        </span>
                      )}

                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(broadcast.created_at), { addSuffix: true })}
                      </span>

                      {broadcast.status === "active" && (
                        <span className="text-xs text-muted-foreground">
                          <Eye className="h-3 w-3 inline mr-1" />
                          {broadcast.view_count || 0} views
                        </span>
                      )}

                      {broadcast.status === "active" && broadcast.requires_acknowledgement && (
                        <span className="text-xs text-emerald-600 dark:text-emerald-400">
                          <CheckCircle className="h-3 w-3 inline mr-1" />
                          {broadcast.acknowledgement_count || 0} acknowledged
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create/Edit Dialog */}
      <CreateBroadcastDialog
        open={isCreateDialogOpen}
        onOpenChange={(open) => {
          setIsCreateDialogOpen(open);
          if (!open) setEditingBroadcast(null);
        }}
        workspaceId={workspaceId}
        editingBroadcast={editingBroadcast}
        onSuccess={handleCreateSuccess}
      />
    </div>
  );
}

