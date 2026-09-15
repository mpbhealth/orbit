import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getUserWorkspaces } from "@/lib/db/workspaces";
import { getHelpState } from "@/lib/actions/help";
import { Sidebar } from "@/components/layout/sidebar";
import { DeferredAppChrome } from "@/components/layout/deferred-app-chrome";
import { SessionBridge } from "@/components/auth/session-bridge";
import { WorkspaceProvider } from "@/providers/workspace-provider";
import { HelpProvider } from "@/providers/help-provider";
import { MobileProvider } from "@/providers/mobile-provider";
import { AppShell } from "@/components/layout/app-shell";
import { AssistantProvider } from "@/components/assistant/assistant-provider";

/**
 * App layout - includes sidebar, command dock, and workspace context
 * Requires authentication - this is Orbit Command OS
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const [helpState, workspaces] = await Promise.all([
    getHelpState(),
    getUserWorkspaces(),
  ]);

  return (
    <WorkspaceProvider initialWorkspaces={workspaces}>
      <SessionBridge user={user} />
      <HelpProvider initialState={helpState}>
        <MobileProvider>
          <AssistantProvider>
            <AppShell>
              <Sidebar />
              <main className="app-main flex-1 overflow-auto pb-20 lg:pb-20 safe-area-bottom">
                {children}
              </main>
              <DeferredAppChrome />
            </AppShell>
          </AssistantProvider>
        </MobileProvider>
      </HelpProvider>
    </WorkspaceProvider>
  );
}

