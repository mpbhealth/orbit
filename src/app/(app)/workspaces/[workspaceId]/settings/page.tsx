import { notFound } from "next/navigation";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { canManageWorkspace } from "@/lib/utils/permissions";

interface SettingsPageProps {
  params: Promise<{ workspaceId: string }>;
}

export default async function SettingsPage({ params }: SettingsPageProps) {
  const { workspaceId } = await params;
  
  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const canManage = canManageWorkspace(workspace.role);

  return (
    <div className="flex flex-col h-full">
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Settings" },
        ]}
      />

      <div className="flex-1 p-6 max-w-2xl">
        <div className="space-y-6">
          {/* General Settings */}
          <Card>
            <CardHeader>
              <CardTitle>General</CardTitle>
              <CardDescription>
                Basic workspace settings and information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Workspace Name</Label>
                <Input
                  id="name"
                  defaultValue={workspace.name}
                  disabled={!canManage}
                />
              </div>
              {canManage && (
                <Button>Save Changes</Button>
              )}
            </CardContent>
          </Card>

          {/* Members */}
          <Card>
            <CardHeader>
              <CardTitle>Members</CardTitle>
              <CardDescription>
                Manage who has access to this workspace
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Member management will be available in a future update.
              </p>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          {workspace.role === "owner" && (
            <Card className="border-destructive">
              <CardHeader>
                <CardTitle className="text-destructive">Danger Zone</CardTitle>
                <CardDescription>
                  Irreversible and destructive actions
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="destructive">Delete Workspace</Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

