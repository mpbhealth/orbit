import { redirect } from "next/navigation";
import { HomeFirstRun } from "@/components/learn/HomeFirstRun";
import { getUserWorkspaces } from "@/lib/db/workspaces";

export default async function AppHomePage() {
  const workspaces = await getUserWorkspaces();

  if (workspaces.length > 0) {
    redirect(`/workspaces/${workspaces[0].id}/station`);
  }

  return <HomeFirstRun />;
}
