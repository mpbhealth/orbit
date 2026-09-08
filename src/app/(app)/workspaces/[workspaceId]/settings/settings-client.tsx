"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Settings, Users, Pencil, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { HelpAnalyticsCard } from "@/components/learn/HelpAnalyticsCard";
import { InboxSettings } from "@/components/settings/inbox-settings";
import type { InboxSetup } from "@/lib/actions/inbox";
import { updateWorkspace, deleteWorkspace, setWorkspaceTrainingMode } from "@/lib/actions/workspaces";
import type { HelpAnalyticsSummary } from "@/lib/learn/analytics";
import { formatDate } from "@/lib/utils/dates";
import { InviteMemberDialog } from "@/components/settings/invite-member-dialog";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/providers/workspace-provider";
import type { Workspace, WorkspaceMembership } from "@/types/database.types";

interface MembershipWithUser extends WorkspaceMembership {
  user?: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    created_at: string;
  } | null;
}

interface SettingsClientProps {
  workspace: Workspace & { role: WorkspaceMembership["role"] };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  memberships: any[];
  canManage: boolean;
  analytics?: HelpAnalyticsSummary | null;
  inbox?: InboxSetup | null;
  mailAccounts?: { id: string; provider: "graph" | "gmail"; email: string; status: string }[];
  initialTab?: string;
  connected?: string;
  setupHint?: string;
}

export function SettingsClient({
  workspace,
  memberships,
  canManage,
  analytics,
  inbox,
  mailAccounts = [],
  initialTab = "general",
  connected,
  setupHint,
}: SettingsClientProps) {
  const router = useRouter();
  const { refreshWorkspaces } = useWorkspace();
  const [name, setName] = useState(workspace.name);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [trainingMode, setTrainingMode] = useState(workspace.training_mode);
  const [isTrainingSaving, setIsTrainingSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim() || name === workspace.name) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    const formData = new FormData();
    formData.append("name", name);
    
    const result = await updateWorkspace(workspace.id, formData);
    
    if (result.success) {
      router.refresh();
    }
    
    setIsEditing(false);
    setIsSaving(false);
  };

  const handleTrainingMode = async (enabled: boolean) => {
    setTrainingMode(enabled);
    setIsTrainingSaving(true);
    const result = await setWorkspaceTrainingMode(workspace.id, enabled);
    if (!result.success) {
      setTrainingMode(workspace.training_mode);
    } else {
      await refreshWorkspaces();
      router.refresh();
    }
    setIsTrainingSaving(false);
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${workspace.name}"? This action cannot be undone and will delete all boards, items, and data in this workspace.`
    );

    if (!confirmed) return;

    const confirmText = window.prompt(
      `Type "${workspace.name}" to confirm deletion:`
    );

    if (confirmText !== workspace.name) {
      alert("Deletion cancelled. The workspace name did not match.");
      return;
    }

    setIsDeleting(true);
    await deleteWorkspace(workspace.id);
    router.push("/home");
  };

  const getRoleBadgeVariant = (role: WorkspaceMembership["role"]) => {
    switch (role) {
      case "owner":
        return "default";
      case "admin":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Workspace Settings</h2>
        <p className="text-muted-foreground text-sm">
          Manage your workspace configuration and members
        </p>
      </div>

      <Tabs defaultValue={initialTab}>
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          {canManage && <TabsTrigger value="danger">Danger Zone</TabsTrigger>}
        </TabsList>

        <TabsContent value="general" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                General Settings
              </CardTitle>
              <CardDescription>
                Basic workspace configuration
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Workspace Name</Label>
                {isEditing ? (
                  <div className="flex gap-2">
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoFocus
                    />
                    <Button onClick={handleSave} disabled={isSaving}>
                      {isSaving ? "Saving..." : "Save"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setName(workspace.name);
                        setIsEditing(false);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <p className="text-lg">{workspace.name}</p>
                    {canManage && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsEditing(true)}
                      >
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <Separator />

              <div className="grid gap-2">
                <Label>Created</Label>
                <p className="text-muted-foreground">
                  {formatDate(workspace.created_at)}
                </p>
              </div>

              <div className="grid gap-2">
                <Label>Your Role</Label>
                <Badge
                  variant={getRoleBadgeVariant(workspace.role)}
                  className="w-fit capitalize"
                >
                  {workspace.role}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {canManage && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5" />
                  Training mode
                </CardTitle>
                <CardDescription>
                  Mark this workspace as a practice space. Members see a banner.
                  Existing tours are not forced to replay.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-4">
                <div>
                  <Label htmlFor="training-mode">Practice workspace</Label>
                  <p className="text-sm text-muted-foreground">
                    Use this for demos and onboarding, not live operations.
                  </p>
                </div>
                <Switch
                  id="training-mode"
                  checked={trainingMode}
                  disabled={isTrainingSaving}
                  onCheckedChange={handleTrainingMode}
                  aria-label="Toggle training mode"
                />
              </CardContent>
            </Card>
          )}

          {canManage && analytics && <HelpAnalyticsCard analytics={analytics} />}
        </TabsContent>

        <TabsContent value="inbox" className="space-y-6 mt-6">
          {inbox ? (
            <InboxSettings
              workspaceId={workspace.id}
              canManage={canManage}
              setup={inbox}
              accounts={mailAccounts}
              connected={connected}
              setupHint={setupHint}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Inbox settings are unavailable.</p>
          )}
        </TabsContent>

        <TabsContent value="members" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Workspace Members
                  </CardTitle>
                  <CardDescription>
                    {memberships.length} member{memberships.length !== 1 ? "s" : ""} in this workspace
                  </CardDescription>
                </div>
                {canManage && (
                  <InviteMemberDialog 
                    workspaceId={workspace.id} 
                    onInvited={() => router.refresh()}
                  />
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {memberships.map((membership) => (
                  <div
                    key={membership.user_id}
                    className="flex items-center justify-between py-3 px-4 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>
                          {(membership.user?.full_name || "U").slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">
                          {membership.user?.full_name || "Unknown user"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Joined {formatDate(membership.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={getRoleBadgeVariant(membership.role)}
                        className="capitalize"
                      >
                        {membership.role}
                      </Badge>
                      <Badge
                        variant={membership.status === "active" ? "default" : "secondary"}
                      >
                        {membership.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {canManage && (
          <TabsContent value="danger" className="space-y-6 mt-6">
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                  <Trash2 className="h-5 w-5" />
                  Delete Workspace
                </CardTitle>
                <CardDescription>
                  Permanently delete this workspace and all of its data. This action cannot be undone.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Delete Workspace"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

