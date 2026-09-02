import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserWorkspaces } from "@/lib/db/workspaces";
import { Rocket, Sparkles } from "lucide-react";

export default async function AppHomePage() {
  const workspaces = await getUserWorkspaces();

  if (workspaces.length > 0) {
    redirect(`/workspaces/${workspaces[0].id}/station`);
  }

  return (
    <div className="flex h-full items-center justify-center relative overflow-hidden">
      <div className="absolute inset-0 orbit-aurora opacity-50" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-3xl" />

      <div className="relative text-center max-w-lg px-6">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 border border-primary/30 mb-6">
          <Rocket className="w-10 h-10 text-primary" />
        </div>

        <h1 className="text-3xl font-bold text-foreground mb-3">
          Welcome to{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">
            ARYX Orbit
          </span>
        </h1>

        <p className="text-lg text-muted-foreground mb-2">
          Your command station for project management
        </p>

        <p className="text-muted-foreground/80 mb-8">
          Create your first workspace to launch Station with boards, tasks,
          quicklinks, and AI-powered briefings.
        </p>

        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-primary">
            <Sparkles className="w-4 h-4" />
            <span>Use the workspace switcher in the sidebar to create a new workspace</span>
          </div>
          <Link href="/learn" className="text-sm font-medium text-primary hover:underline">
            Or browse the Learning Center first
          </Link>

          <div className="grid grid-cols-3 gap-4 mt-6 text-xs">
            <div className="p-3 rounded-xl bg-card/50 border border-border/50 dark:bg-white/[0.02] dark:border-white/5">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">🎯</span>
              </div>
              <p className="text-muted-foreground">Mission Briefings</p>
            </div>
            <div className="p-3 rounded-xl bg-card/50 border border-border/50 dark:bg-white/[0.02] dark:border-white/5">
              <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">🚀</span>
              </div>
              <p className="text-muted-foreground">Galaxy Quicklinks</p>
            </div>
            <div className="p-3 rounded-xl bg-card/50 border border-border/50 dark:bg-white/[0.02] dark:border-white/5">
              <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">⚡</span>
              </div>
              <p className="text-muted-foreground">Automations</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
