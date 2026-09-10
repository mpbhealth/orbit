import { redirect } from "next/navigation";
import { GuestPathGuard } from "@/components/layout/guest-path-guard";
import { getWorkspaceWithRole } from "@/lib/db/workspaces";
import { APP } from "@/lib/nav";

const WORKSPACE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  if (!WORKSPACE_ID.test(workspaceId)) {
    redirect(APP.home);
  }

  const workspace = await getWorkspaceWithRole(workspaceId);
  if (!workspace) {
    redirect(APP.home);
  }

  return (
    <GuestPathGuard isGuest={Boolean(workspace.isGuest)} workspaceId={workspaceId}>
      {children}
    </GuestPathGuard>
  );
}
