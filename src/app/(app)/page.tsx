import { redirect } from "next/navigation";
import { getUserWorkspaces } from "@/lib/db/workspaces";
import { Rocket, Sparkles, ArrowRight } from "lucide-react";

/**
 * Root app page - redirects to Station (Command Center) or shows onboarding
 * The Station is the "first tab they open every morning"
 */
export default async function AppPage() {
  const workspaces = await getUserWorkspaces();

  if (workspaces.length > 0) {
    // Redirect to the Station - the personal Starship Command Center
    redirect(`/workspaces/${workspaces[0].id}/station`);
  }

  // Show onboarding/create workspace page with Orbit Universe branding
  return (
    <div className="flex h-full items-center justify-center relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 orbit-aurora opacity-30" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-violet-500/10 rounded-full blur-3xl" />

      <div className="relative text-center max-w-lg px-6">
        {/* Icon */}
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border border-cyan-500/30 mb-6">
          <Rocket className="w-10 h-10 text-cyan-400" />
        </div>

        <h1 className="text-3xl font-bold text-white mb-3">
          Welcome to <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-violet-400">MPB Orbit</span>
        </h1>
        
        <p className="text-lg text-slate-300 mb-2">
          Your Personal Starship Command Station
        </p>
        
        <p className="text-slate-400 mb-8">
          Create your first workspace to launch your command station with boards, tasks, 
          quicklinks, and AI-powered briefings.
        </p>

        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-cyan-400">
            <Sparkles className="w-4 h-4" />
            <span>Use the workspace switcher in the sidebar to create a new workspace</span>
          </div>
          
          {/* Feature highlights */}
          <div className="grid grid-cols-3 gap-4 mt-6 text-xs">
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">🎯</span>
              </div>
              <p className="text-slate-400">Mission Briefings</p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">🚀</span>
              </div>
              <p className="text-slate-400">Galaxy Quicklinks</p>
            </div>
            <div className="p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center mx-auto mb-2">
                <span className="text-lg">⚡</span>
              </div>
              <p className="text-slate-400">Automations</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

