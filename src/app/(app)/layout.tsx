import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/layout/command-palette";
import { KeyboardShortcutsDialog } from "@/components/layout/keyboard-shortcuts-dialog";
import { CommandDock } from "@/components/orbit/CommandDock";
import { WorkspaceProvider } from "@/providers/workspace-provider";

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

  return (
    <WorkspaceProvider>
      <div className="flex h-screen overflow-hidden bg-background">
        <Sidebar />
        <main className="flex-1 overflow-auto pb-20">{children}</main>
        <CommandPalette />
        <KeyboardShortcutsDialog />
        <CommandDock />
      </div>
    </WorkspaceProvider>
  );
}

