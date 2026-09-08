import { notFound } from "next/navigation";
import { getHelpAnalytics } from "@/lib/actions/help";
import { getInboxSetup } from "@/lib/actions/inbox";
import { listMailAccounts } from "@/lib/actions/mail";
import { getWorkspaceWithRole, getWorkspaceMemberships } from "@/lib/db/workspaces";
import { Header } from "@/components/layout/header";
import { SettingsClient } from "./settings-client";
import { canManageWorkspace } from "@/lib/utils/permissions";
import { ChecklistOnVisit } from "@/components/learn/ChecklistOnVisit";

interface SettingsPageProps {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ tab?: string; connected?: string; setup?: string }>;
}

const SETTINGS_TABS = new Set(["general", "inbox", "members", "danger"]);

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
  const [analytics, inbox, mail] = await Promise.all([
    canManage ? getHelpAnalytics(workspaceId) : Promise.resolve(null),
    getInboxSetup(workspaceId),
    listMailAccounts(workspaceId),
  ]);

  return (
    <div className="flex flex-col h-full">
      <ChecklistOnVisit itemId="invite" />
      <Header
        breadcrumbs={[
          { label: workspace.name, href: `/workspaces/${workspaceId}/boards` },
          { label: "Settings" },
        ]}
      />

      <div className="flex-1 p-6 overflow-auto">
        <SettingsClient
          workspace={workspace}
          memberships={memberships}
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
