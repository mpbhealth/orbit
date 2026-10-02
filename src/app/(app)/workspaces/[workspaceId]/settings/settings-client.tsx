"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Settings, Users, Pencil, Trash2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { HelpAnalyticsCard } from "@/components/learn/HelpAnalyticsCard";
import { LearnSpot } from "@/components/learn/LearnSpot";
import { InboxSettings } from "@/components/settings/inbox-settings";
import { CommandDockSettings } from "@/components/settings/command-dock-settings";
import type { InboxSetup } from "@/lib/actions/inbox";
import {
  updateWorkspace,
  deleteWorkspace,
  setWorkspaceTrainingMode,
  setWorkspaceAccountsOrg,
  resendWorkspaceInvitation,
  revokeWorkspaceInvitation,
} from "@/lib/actions/workspaces";
import type { AccountsOrgChoice } from "@/lib/accounts/session-org";
import type { HelpAnalyticsSummary } from "@/lib/learn/analytics";
import { formatDate } from "@/lib/utils/dates";
import { InviteMemberDialog } from "@/components/settings/invite-member-dialog";
import { MemberAccessRow } from "@/components/settings/member-access-row";
import { Switch } from "@/components/ui/switch";
import { useWorkspace } from "@/providers/workspace-provider";
import type { Workspace, WorkspaceMembership } from "@/types/database.types";
import type { WorkspaceInvitationRow, WorkspaceMemberRow } from "@/lib/db/workspaces";
import type { WorkspaceRole } from "@/lib/utils/permissions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/lib/hooks/use-toast";

interface SettingsClientProps {
  workspace: Workspace & { role: WorkspaceMembership["role"] };
  memberships: WorkspaceMemberRow[];
  invitations?: WorkspaceInvitationRow[];
  accountsOrgs?: AccountsOrgChoice[];
  currentUserId?: string | null;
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
  invitations = [],
  accountsOrgs = [],
  currentUserId = null,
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
  const { toast } = useToast();
  const ownerCount = memberships.filter((row) => row.role === "owner").length;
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
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="inbox">Inbox</TabsTrigger>
          <TabsTrigger value="dock">Command Dock</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
          {canManage && <TabsTrigger value="danger">Danger Zone</TabsTrigger>}
        </TabsList>

        <TabsContent value="general" className="space-y-6 mt-6">
          <LearnSpot id="settings.general" className="block space-y-6">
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

              {canManage && (
                <div className="grid gap-2">
                  <Label htmlFor="accounts-org">ARYX Accounts organization</Label>
                  <p className="text-sm text-muted-foreground">
                    People sign in through this organization on ARYX Accounts.
                    Link it before inviting people.
                  </p>
                  {accountsOrgs.length === 0 && !workspace.accounts_org_id ? (
                    <p className="text-sm text-muted-foreground">
                      A workspace owner who is an owner or admin of your ARYX
                      organization links it: open Orbit from ARYX Accounts with
                      that organization, then link it here within an hour.
                    </p>
                  ) : (
                    <Select
                      value={workspace.accounts_org_id || undefined}
                      onValueChange={async (value) => {
                        const result = await setWorkspaceAccountsOrg(workspace.id, value || null);
                        if (!result.success) {
                          toast({
                            title: "Could not link organization",
                            description: result.error,
                            variant: "destructive",
                          });
                          return;
                        }
                        toast({ title: "Organization linked" });
                        router.refresh();
                      }}
                    >
                      <SelectTrigger id="accounts-org" className="max-w-md">
                        <SelectValue placeholder="Select your ARYX organization" />
                      </SelectTrigger>
                      <SelectContent>
                        {workspace.accounts_org_id &&
                        !accountsOrgs.some(
                          (org) => org.accounts_org_id === workspace.accounts_org_id
                        ) ? (
                          <SelectItem value={workspace.accounts_org_id} disabled>
                            Linked organization
                          </SelectItem>
                        ) : null}
                        {accountsOrgs.map((org) => (
                          <SelectItem key={org.accounts_org_id} value={org.accounts_org_id}>
                            {org.slug ? `${org.name} (${org.slug})` : org.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}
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
          </LearnSpot>
        </TabsContent>

        <TabsContent value="inbox" className="space-y-6 mt-6">
          <LearnSpot id="settings.inbox" className="block">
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
          </LearnSpot>
        </TabsContent>

        <TabsContent value="dock" className="space-y-6 mt-6">
          <LearnSpot id="settings.dock" className="block">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Command Dock
              </CardTitle>
              <CardDescription>
                Change the icons on your dock for this workspace
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CommandDockSettings workspaceId={workspace.id} />
            </CardContent>
          </Card>
          </LearnSpot>
        </TabsContent>

        <TabsContent value="members" className="space-y-6 mt-6">
          <LearnSpot id="settings.members" className="block">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Workspace Members
                  </CardTitle>
                  <CardDescription>
                    {memberships.length} member{memberships.length !== 1 ? "s" : ""}
                    {invitations.length > 0
                      ? ` · ${invitations.length} pending invite${invitations.length !== 1 ? "s" : ""}`
                      : ""}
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
            <CardContent className="space-y-4">
              {canManage && !workspace.accounts_org_id ? (
                <p className="text-sm text-muted-foreground">
                  Link your ARYX Accounts organization on the General tab before inviting people.
                </p>
              ) : null}
              {memberships.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active members yet.</p>
              ) : (
                <div className="space-y-3">
                  {memberships.map((membership) => (
                    <MemberAccessRow
                      key={membership.user_id}
                      workspaceId={workspace.id}
                      membership={membership}
                      actorRole={workspace.role as WorkspaceRole}
                      actorUserId={currentUserId}
                      ownerCount={ownerCount}
                    />
                  ))}
                </div>
              )}
              {invitations.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Pending invites</p>
                  {invitations.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="flex flex-col gap-3 py-3 px-4 border rounded-lg sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-medium">{invitation.email}</p>
                        <p className="text-xs text-muted-foreground">
                          {invitation.role} · expires {formatDate(invitation.expires_at)}
                        </p>
                      </div>
                      {canManage ? (
                        <div className="flex items-center gap-2">
                          {invitation.acceptUrl ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(invitation.acceptUrl!);
                                  toast({
                                    title: "Sign-in link copied",
                                    description: `Send this to ${invitation.email}. They join when they open Orbit from ARYX Accounts.`,
                                  });
                                } catch {
                                  toast({
                                    title: "Could not copy link",
                                    description: invitation.acceptUrl,
                                    variant: "destructive",
                                  });
                                }
                              }}
                            >
                              <Copy className="mr-1 h-3.5 w-3.5" />
                              Copy link
                            </Button>
                          ) : null}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              const result = await resendWorkspaceInvitation(
                                workspace.id,
                                invitation.id
                              );
                              const acceptUrl = result.data?.acceptUrl;
                              if (result.success && acceptUrl) {
                                await navigator.clipboard.writeText(acceptUrl).catch(() => {});
                              }
                              toast({
                                title: result.success ? "Invite ready" : "Could not resend",
                                description: result.success
                                  ? result.warning
                                    ? `${result.warning} Sign-in link copied.`
                                    : "Sign-in link copied. They join when they open Orbit from ARYX Accounts."
                                  : result.error,
                                variant: result.success ? "default" : "destructive",
                              });
                              if (result.success) router.refresh();
                            }}
                          >
                            Resend
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              const result = await revokeWorkspaceInvitation(
                                workspace.id,
                                invitation.id
                              );
                              toast({
                                title: result.success ? "Invite revoked" : "Could not revoke",
                                description: result.success ? result.warning : result.error,
                                variant: result.success ? "default" : "destructive",
                              });
                              if (result.success) router.refresh();
                            }}
                          >
                            Revoke
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
          </LearnSpot>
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

