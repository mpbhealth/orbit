import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { getHelpState } from "@/lib/actions/help";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { KeyboardShortcutsDialog } from "@/components/layout/keyboard-shortcuts-dialog";
import { CommandDock } from "@/components/orbit/CommandDock";
import { HelpHost } from "@/components/learn/HelpHost";
import { WorkspaceProvider } from "@/providers/workspace-provider";
import { HelpProvider } from "@/providers/help-provider";
import { MobileProvider } from "@/providers/mobile-provider";
import { AppShell } from "@/components/layout/app-shell";
import { AssistantProvider } from "@/components/assistant/assistant-provider";
import { AssistantBubble } from "@/components/assistant/assistant-bubble";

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

  const helpState = await getHelpState();

  return (
    <WorkspaceProvider>
      <HelpProvider initialState={helpState}>
        <MobileProvider>
          <AssistantProvider>
            <AppShell>
              <Sidebar />
              <main className="flex-1 overflow-auto pb-20 lg:pb-20 safe-area-bottom">
                {children}
              </main>
              <CommandPalette />
              <KeyboardShortcutsDialog />
              <CommandDock />
              <AssistantBubble />
              <HelpHost />
            </AppShell>
          </AssistantProvider>
        </MobileProvider>
      </HelpProvider>
    </WorkspaceProvider>
  );
}

