import { notFound } from "next/navigation";
import { getHelpAnalytics } from "@/lib/actions/help";
import { getInboxSetup } from "@/lib/actions/inbox";
import { listMailAccounts } from "@/lib/actions/mail";
import { getWorkspaceWithRole, getWorkspaceMemberships, getWorkspaceInvitations } from "@/lib/db/workspaces";
import { listWorkspaceAccountsOrgs } from "@/lib/actions/workspaces";
import { listPendingAccountsInviteUrls } from "@/lib/accounts/orgs";
import { getUser } from "@/lib/supabase/server";
import { Header } from "@/components/layout/header";
import { SettingsClient } from "./settings-client";
import { canManageWorkspace } from "@/lib/utils/permissions";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";

interface SettingsPageProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ tab?: string; connected?: string; setup?: string }>;
}

const SETTINGS_TABS = new Set(["general", "inbox", "dock", "members", "danger"]);

export default async function SettingsPage(props: SettingsPageProps) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const { workspaceId } = params;
  const requestedTab = searchParams.tab || "general";
  const initialTab = SETTINGS_TABS.has(requestedTab) ? requestedTab : "general";

  const workspace = await getWorkspaceWithRole(workspaceId);

  if (!workspace) {
    notFound();
  }

  const memberships = await getWorkspaceMemberships(workspaceId);
  const canManage = canManageWorkspace(workspace.role);
  const [analytics, inbox, mail, invitations, accountsOrgs, user] = await Promise.all([
    canManage ? getHelpAnalytics(workspaceId) : Promise.resolve(null),
    getInboxSetup(workspaceId),
    listMailAccounts(workspaceId),
    canManage ? getWorkspaceInvitations(workspaceId) : Promise.resolve([]),
    canManage ? listWorkspaceAccountsOrgs(workspaceId) : Promise.resolve([]),
    getUser(),
  ]);

  const inviteUrls =
    canManage && workspace.accounts_org_id
      ? await listPendingAccountsInviteUrls(
          workspace.accounts_org_id,
          invitations.map((invitation) => invitation.email)
        )
      : {};
  const invitationsWithLinks = invitations.map((invitation) => ({
    ...invitation,
    acceptUrl: inviteUrls[invitation.email.toLowerCase()] ?? null,
  }));

  return (
    <div className="flex flex-col h-full">
      <ChecklistOnVisit itemId="invite" />
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Settings" },
        ]}
        className="hidden lg:flex"
      />

      <div className="flex-1 p-6 overflow-auto" data-tour="settings-page">
        <SettingsClient
          workspace={workspace}
          memberships={memberships}
          invitations={invitationsWithLinks}
          accountsOrgs={accountsOrgs}
          currentUserId={user?.id ?? null}
          canManage={canManage}
          analytics={analytics}
          inbox={inbox}
          mailAccounts={mail.accounts}
          initialTab={initialTab}
          connected={searchParams.connected}
          setupHint={searchParams.setup}
        />
      </div>
    </div>
  );
}
