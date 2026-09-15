import { Suspense } from "react";
import { getUser, createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AutomationsContent } from "./AutomationsContent";
import { Loader2 } from "lucide-react";
import { PageBackBar } from "@/components/layout/page-back-button";
import { LearnSpot } from "@/components/learn/LearnSpot";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export const metadata = {
  title: "Automations | ARYX Orbit",
  description: "Automation rules and workflow builder",
};

async function getAutomationsData(workspaceId: string) {
  const supabase = await createClient();

  // Get automation rules
  const { data: rules } = await supabase
    .from("automation_rules")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  // Get recent runs
  const ruleIds = rules?.map((r) => r.id) || [];
  const { data: runs } = await supabase
    .from("automation_runs")
    .select("*")
    .in("rule_id", ruleIds)
    .order("created_at", { ascending: false })
    .limit(50);

  // Get boards for rule building
  const { data: boards } = await supabase
    .from("boards")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null);

  return {
    rules: rules || [],
    runs: runs || [],
    boards: boards || [],
  };
}

export default async function AutomationsPage(props: PageProps) {
  const params = await props.params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const { workspaceId } = params;
  const data = await getAutomationsData(workspaceId);

  return (
    <LearnSpot id="automations.page" className="flex flex-col h-full overflow-hidden">
    <div className="flex flex-col h-full overflow-hidden" data-tour="automations-page">
      <PageBackBar />
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <AutomationsContent
          workspaceId={workspaceId}
          userId={user.id}
          initialData={data}
        />
      </Suspense>
    </div>
    </LearnSpot>
  );
}
