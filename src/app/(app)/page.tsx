import { redirect } from "next/navigation";
import { getUserWorkspaces } from "@/lib/db/workspaces";

/**
 * Root app page - redirects to first workspace or shows onboarding
 */
export default async function AppPage() {
  const workspaces = await getUserWorkspaces();

  if (workspaces.length > 0) {
    redirect(`/workspaces/${workspaces[0].id}/boards`);
  }

  // Show onboarding/create workspace page
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-bold mb-2">Welcome to MPB Orbit</h1>
        <p className="text-muted-foreground mb-6">
          Create your first workspace to get started with boards, tasks, and collaboration.
        </p>
        <p className="text-sm text-muted-foreground">
          Use the workspace switcher in the sidebar to create a new workspace.
        </p>
      </div>
    </div>
  );
}

