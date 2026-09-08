"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/hooks/use-toast";
import { formatDate } from "@/lib/utils/dates";
import {
  assignableWorkspaceRoles,
  canChangeMemberRole,
  canRemoveWorkspaceMember,
  getRoleDisplayName,
  type WorkspaceRole,
} from "@/lib/utils/permissions";
import { removeMember, updateMemberRole } from "@/lib/actions/workspaces";
import type { WorkspaceMemberRow } from "@/lib/db/workspaces";

function roleBadgeVariant(role: WorkspaceRole) {
  if (role === "owner") return "default" as const;
  if (role === "admin") return "secondary" as const;
  return "outline" as const;
}

export function MemberAccessRow({
  workspaceId,
  membership,
  actorRole,
  actorUserId,
  ownerCount,
}: {
  workspaceId: string;
  membership: WorkspaceMemberRow;
  actorRole: WorkspaceRole;
  actorUserId: string | null;
  ownerCount: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const role = membership.role;
  const name = membership.user?.full_name || "Unknown user";
  const isYou = Boolean(actorUserId && actorUserId === membership.user_id);

  const lock = canChangeMemberRole({
    actorRole,
    actorUserId: actorUserId || "",
    targetUserId: membership.user_id,
    currentRole: role,
    nextRole: assignableWorkspaceRoles(actorRole).find((item) => item !== role) || role,
    ownerCount,
  });
  const canEdit = lock.allowed && assignableWorkspaceRoles(actorRole).includes(role);
  const remove = canRemoveWorkspaceMember({
    actorRole,
    actorUserId: actorUserId || "",
    targetUserId: membership.user_id,
    targetRole: role,
    ownerCount,
  });

  const onRoleChange = (next: string) => {
    startTransition(async () => {
      const result = await updateMemberRole(workspaceId, membership.user_id, next as WorkspaceRole);
      if (!result.success) {
        toast({ title: "Could not change access", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: "Access updated", description: `${name} is now ${getRoleDisplayName(next as WorkspaceRole)}.` });
      router.refresh();
    });
  };

  const onRemove = () => {
    if (!window.confirm(`Remove ${name} from this workspace? They will lose access immediately.`)) {
      return;
    }
    startTransition(async () => {
      const result = await removeMember(workspaceId, membership.user_id);
      if (!result.success) {
        toast({ title: "Could not remove member", description: result.error, variant: "destructive" });
        return;
      }
      toast({ title: "Member removed", description: `${name} no longer has access.` });
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3 py-3 px-4 border rounded-lg sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar>
          {membership.user?.avatar_url ? (
            <AvatarImage src={membership.user.avatar_url} alt="" />
          ) : null}
          <AvatarFallback>{name.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="font-medium truncate">
            {name}
            {isYou ? <span className="text-muted-foreground font-normal"> (you)</span> : null}
          </p>
          <p className="text-xs text-muted-foreground">Joined {formatDate(membership.created_at)}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {canEdit ? (
          <Select value={role} onValueChange={onRoleChange} disabled={isPending}>
            <SelectTrigger className="w-36" aria-label={`Access level for ${name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {assignableWorkspaceRoles(actorRole).map((option) => (
                <SelectItem key={option} value={option}>
                  {getRoleDisplayName(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Badge variant={roleBadgeVariant(role)} className="capitalize">
            {getRoleDisplayName(role)}
          </Badge>
        )}
        {!canEdit && !lock.allowed && actorRole !== "member" && actorRole !== "viewer" ? (
          <p className="text-xs text-muted-foreground max-w-40">{lock.reason}</p>
        ) : null}
        {remove.allowed ? (
          <Button variant="ghost" size="sm" onClick={onRemove} disabled={isPending} aria-label={`Remove ${name}`}>
            Remove
          </Button>
        ) : null}
      </div>
    </div>
  );
}
