"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichEditor } from "@/components/composer/rich-editor";
import { htmlToPlainText, sanitizeComposerHtml } from "@/lib/composer/sanitize";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Megaphone,
  AlertTriangle,
  AlertOctagon,
  PartyPopper,
  Calendar,
  Clock,
  Users,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Broadcast, BroadcastPriority } from "@/types/station.types";
import { createBroadcast, updateBroadcast } from "@/lib/actions/station";
import { useToast } from "@/lib/hooks/use-toast";

interface CreateBroadcastDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  editingBroadcast?: Broadcast | null;
  onSuccess?: (broadcast: Broadcast) => void;
}

const priorityOptions: {
  value: BroadcastPriority;
  label: string;
  icon: React.ElementType;
  color: string;
}[] = [
  { value: "info", label: "Info", icon: Megaphone, color: "text-cyan-700 dark:text-cyan-400" },
  { value: "warning", label: "Warning", icon: AlertTriangle, color: "text-amber-600 dark:text-amber-400" },
  { value: "critical", label: "Critical", icon: AlertOctagon, color: "text-rose-600 dark:text-rose-400" },
  { value: "celebration", label: "Celebration", icon: PartyPopper, color: "text-violet-600 dark:text-violet-400" },
];

const roleOptions = [
  { value: "owner", label: "Owners" },
  { value: "admin", label: "Admins" },
  { value: "member", label: "Members" },
  { value: "viewer", label: "Viewers" },
];

export function CreateBroadcastDialog({
  open,
  onOpenChange,
  workspaceId,
  editingBroadcast,
  onSuccess,
}: CreateBroadcastDialogProps) {
  const isEditing = !!editingBroadcast;

  const [title, setTitle] = useState(editingBroadcast?.title || "");
  const [body, setBody] = useState(editingBroadcast?.body || "");
  const [priority, setPriority] = useState<BroadcastPriority>(
    editingBroadcast?.priority || "info"
  );
  const [targetRoles, setTargetRoles] = useState<string[]>(
    editingBroadcast?.target_roles || []
  );
  const [requiresAcknowledgement, setRequiresAcknowledgement] = useState(
    editingBroadcast?.requires_acknowledgement || false
  );
  const [acknowledgementDeadline, setAcknowledgementDeadline] = useState(
    editingBroadcast?.acknowledgement_deadline?.slice(0, 16) || ""
  );
  const [publishAt, setPublishAt] = useState(
    editingBroadcast?.publish_at?.slice(0, 16) || ""
  );
  const [expiresAt, setExpiresAt] = useState(
    editingBroadcast?.expires_at?.slice(0, 16) || ""
  );
  const [actionUrl, setActionUrl] = useState(editingBroadcast?.action_url || "");
  const [actionLabel, setActionLabel] = useState(editingBroadcast?.action_label || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const { toast } = useToast();

  const handleRoleToggle = (role: string) => {
    setTargetRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSubmit = async (asDraft: boolean = false) => {
    if (!title.trim() || !body.trim()) return;

    setIsSubmitting(true);

    try {
      const broadcastData = {
        workspace_id: workspaceId,
        title: title.trim(),
        body: body.trim(),
        priority,
        target_roles: targetRoles.length > 0 ? targetRoles : undefined,
        requires_acknowledgement: requiresAcknowledgement,
        acknowledgement_deadline: acknowledgementDeadline
          ? new Date(acknowledgementDeadline).toISOString()
          : undefined,
        publish_at: asDraft && publishAt
          ? new Date(publishAt).toISOString()
          : undefined,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        action_url: actionUrl.trim() || undefined,
        action_label: actionLabel.trim() || undefined,
      };

      let result;
      if (isEditing && editingBroadcast) {
        result = await updateBroadcast(editingBroadcast.id, {
          ...broadcastData,
          status: asDraft ? "draft" : editingBroadcast.status,
        });
      } else {
        result = await createBroadcast(broadcastData);
      }

      if (result.success && result.broadcast) {
        onSuccess?.(result.broadcast);
        onOpenChange(false);
        resetForm();
      } else {
        toast({
          title: "Could not save announcement",
          description: result.error || "Try again",
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setTitle("");
    setBody("");
    setPriority("info");
    setTargetRoles([]);
    setRequiresAcknowledgement(false);
    setAcknowledgementDeadline("");
    setPublishAt("");
    setExpiresAt("");
    setActionUrl("");
    setActionLabel("");
    setShowPreview(false);
  };

  const selectedPriority = priorityOptions.find((p) => p.value === priority)!;
  const PriorityIcon = selectedPriority.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            {isEditing ? "Edit Broadcast" : "Create Broadcast"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update this broadcast for squadron members"
              : "Send an announcement to squadron members about deadlines or important notices"}
          </DialogDescription>
        </DialogHeader>

        {!showPreview ? (
          <div className="space-y-6 py-4">
            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                placeholder="Enter broadcast title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* Body */}
            <div className="space-y-2">
              <Label htmlFor="body">Message</Label>
              <RichEditor
                placeholder="Write your announcement…"
                onChange={(html, text) => {
                  setBody(text.trim() || htmlToPlainText(sanitizeComposerHtml(html)));
                }}
              />
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <Label>Priority</Label>
              <div className="grid grid-cols-4 gap-2">
                {priorityOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setPriority(option.value)}
                      className={cn(
                        "flex flex-col items-center gap-1 p-3 rounded-lg border transition-all",
                        priority === option.value
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50"
                      )}
                    >
                      <Icon className={cn("h-5 w-5", option.color)} />
                      <span className="text-xs font-medium">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Roles */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Target Roles (leave empty for all)
              </Label>
              <div className="flex flex-wrap gap-3">
                {roleOptions.map((role) => (
                  <label
                    key={role.value}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <Checkbox
                      checked={targetRoles.includes(role.value)}
                      onCheckedChange={() => handleRoleToggle(role.value)}
                    />
                    <span className="text-sm">{role.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Scheduling */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="publishAt" className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Schedule Publish
                </Label>
                <Input
                  id="publishAt"
                  type="datetime-local"
                  value={publishAt}
                  onChange={(e) => setPublishAt(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Leave empty to publish immediately.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="expiresAt" className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Expiration Date
                </Label>
                <Input
                  id="expiresAt"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  When should this broadcast stop showing
                </p>
              </div>
            </div>

            {/* Acknowledgement */}
            <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-base">Require Acknowledgement</Label>
                  <p className="text-sm text-muted-foreground">
                    Members must acknowledge they&apos;ve seen this broadcast
                  </p>
                </div>
                <Switch
                  checked={requiresAcknowledgement}
                  onCheckedChange={setRequiresAcknowledgement}
                />
              </div>

              {requiresAcknowledgement && (
                <div className="space-y-2">
                  <Label htmlFor="ackDeadline">Acknowledgement Deadline</Label>
                  <Input
                    id="ackDeadline"
                    type="datetime-local"
                    value={acknowledgementDeadline}
                    onChange={(e) => setAcknowledgementDeadline(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Action Button */}
            <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
              <Label className="text-base">Action Button (Optional)</Label>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="actionLabel">Button Label</Label>
                  <Input
                    id="actionLabel"
                    placeholder="Learn more"
                    value={actionLabel}
                    onChange={(e) => setActionLabel(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="actionUrl">Button URL</Label>
                  <Input
                    id="actionUrl"
                    type="url"
                    placeholder="https://..."
                    value={actionUrl}
                    onChange={(e) => setActionUrl(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Preview Mode */
          <div className="py-4">
            <div
              className={cn(
                "rounded-xl border p-4",
                priority === "info" && "border-cyan-500/30 bg-cyan-500/5",
                priority === "warning" && "border-amber-500/30 bg-amber-500/5",
                priority === "critical" && "border-rose-500/30 bg-rose-500/5",
                priority === "celebration" && "border-violet-500/30 bg-violet-500/5"
              )}
            >
              <div className="flex items-start gap-4">
                <div
                  className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center",
                    "bg-muted border border-border"
                  )}
                >
                  <PriorityIcon className={cn("w-5 h-5", selectedPriority.color)} />
                </div>
                <div className="flex-1">
                  <h4 className={cn("text-sm font-semibold", selectedPriority.color)}>
                    {title || "Broadcast Title"}
                  </h4>
                  <p className="text-sm text-muted-foreground mt-1">
                    {body || "Your broadcast message will appear here..."}
                  </p>
                  <div className="flex items-center gap-4 mt-3">
                    {actionUrl && (
                      <span className="text-xs px-3 py-1 rounded-lg bg-muted border border-border">
                        {actionLabel || "Learn more"}
                      </span>
                    )}
                    {requiresAcknowledgement && (
                      <span className="text-xs px-3 py-1 rounded-lg bg-muted border border-border">
                        Acknowledge
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 space-y-2 text-sm text-muted-foreground">
              {targetRoles.length > 0 && (
                <p>Target: {targetRoles.join(", ")}</p>
              )}
              {publishAt && (
                <p>Scheduled: {new Date(publishAt).toLocaleString()}</p>
              )}
              {expiresAt && (
                <p>Expires: {new Date(expiresAt).toLocaleString()}</p>
              )}
              {requiresAcknowledgement && acknowledgementDeadline && (
                <p>
                  Acknowledgement deadline:{" "}
                  {new Date(acknowledgementDeadline).toLocaleString()}
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowPreview(!showPreview)}
          >
            <Eye className="h-4 w-4 mr-2" />
            {showPreview ? "Edit" : "Preview"}
          </Button>
          <div className="flex gap-2 ml-auto">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            {publishAt && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => handleSubmit(true)}
                disabled={isSubmitting || !title.trim() || !body.trim()}
              >
                Save as Draft
              </Button>
            )}
            <Button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={isSubmitting || !title.trim() || !body.trim()}
            >
              {isSubmitting
                ? "Saving..."
                : isEditing
                ? "Update Broadcast"
                : publishAt
                ? "Schedule"
                : "Publish Now"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

