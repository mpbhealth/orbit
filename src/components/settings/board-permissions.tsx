"use client";

import { useState, useEffect } from "react";
import { Loader2, Plus, X, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  getBoardMembershipsAction,
  removeBoardMembershipAction,
  upsertBoardMembershipAction,
} from "@/lib/actions/permissions";
import type { BoardMembership, Profile } from "@/types/database.types";

interface BoardPermissionsProps {
  boardId: string;
  workspaceMembers: Profile[];
  canManage: boolean;
}

export function BoardPermissions({
  boardId,
  workspaceMembers,
  canManage,
}: BoardPermissionsProps) {
  const [memberships, setMemberships] = useState<Array<BoardMembership & { profile?: { full_name: string | null } }>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    fetchMemberships();
  }, [boardId]);

  const fetchMemberships = async () => {
    setIsLoading(true);
    const data = await getBoardMembershipsAction(boardId);
    setMemberships(data);
    setIsLoading(false);
  };

  const handleAddMember = async () => {
    if (!selectedUserId) return;

    setIsAdding(true);
    await upsertBoardMembershipAction(boardId, selectedUserId, {
      role: "member",
      can_edit: true,
      can_comment: true,
      can_view: true,
    });
    setSelectedUserId("");
    await fetchMemberships();
    setIsAdding(false);
  };

  const handleUpdatePermission = async (
    userId: string,
    key: "can_edit" | "can_comment" | "can_view",
    value: boolean
  ) => {
    const membership = memberships.find((m) => m.user_id === userId);
    if (!membership) return;

    await upsertBoardMembershipAction(boardId, userId, {
      role: membership.role,
      can_edit: key === "can_edit" ? value : membership.can_edit,
      can_comment: key === "can_comment" ? value : membership.can_comment,
      can_view: key === "can_view" ? value : membership.can_view,
    });
    await fetchMemberships();
  };

  const handleUpdateRole = async (userId: string, role: "admin" | "member" | "viewer") => {
    const membership = memberships.find((m) => m.user_id === userId);
    if (!membership) return;

    await upsertBoardMembershipAction(boardId, userId, {
      role,
      can_edit: membership.can_edit,
      can_comment: membership.can_comment,
      can_view: membership.can_view,
    });
    await fetchMemberships();
  };

  const handleRemoveMember = async (userId: string) => {
    const confirmed = window.confirm("Remove this member's board-level permissions?");
    if (confirmed) {
      await removeBoardMembershipAction(boardId, userId);
      await fetchMemberships();
    }
  };

  // Get members who don't have board-level overrides
  const availableMembers = workspaceMembers.filter(
    (m) => !memberships.some((bm) => bm.user_id === m.id)
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Board Permissions
        </CardTitle>
        <CardDescription>
          Override workspace permissions for specific members on this board.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Add member */}
        {canManage && availableMembers.length > 0 && (
          <div className="flex items-center gap-2">
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select a member to add" />
              </SelectTrigger>
              <SelectContent>
                {availableMembers.map((member) => (
                  <SelectItem key={member.id} value={member.id}>
                    {member.full_name || "Unnamed user"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleAddMember}
              disabled={!selectedUserId || isAdding}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>
        )}

        {/* Member list */}
        {memberships.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No board-level permission overrides. All members use their workspace permissions.
          </p>
        ) : (
          <div className="space-y-4">
            {memberships.map((membership) => (
              <div
                key={membership.user_id}
                className="flex items-start gap-4 p-4 border rounded-lg"
              >
                <Avatar className="h-10 w-10">
                  <AvatarFallback>
                    {(membership.profile?.full_name || "U").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        {membership.profile?.full_name || "Unknown user"}
                      </p>
                      {canManage ? (
                        <Select
                          value={membership.role}
                          onValueChange={(v) =>
                            handleUpdateRole(membership.user_id, v as "admin" | "member" | "viewer")
                          }
                        >
                          <SelectTrigger className="h-7 w-24 mt-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="secondary" className="mt-1">
                          {membership.role}
                        </Badge>
                      )}
                    </div>
                    {canManage && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveMember(membership.user_id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {canManage && (
                    <div className="grid grid-cols-3 gap-4">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Can View</Label>
                        <Switch
                          checked={membership.can_view}
                          onCheckedChange={(v) =>
                            handleUpdatePermission(membership.user_id, "can_view", v)
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Can Edit</Label>
                        <Switch
                          checked={membership.can_edit}
                          onCheckedChange={(v) =>
                            handleUpdatePermission(membership.user_id, "can_edit", v)
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Can Comment</Label>
                        <Switch
                          checked={membership.can_comment}
                          onCheckedChange={(v) =>
                            handleUpdatePermission(membership.user_id, "can_comment", v)
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

