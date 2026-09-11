import { Suspense } from "react";
import { getUser, createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DashboardContent } from "./DashboardContent";
import { Loader2 } from "lucide-react";
import { PageBackBar } from "@/components/layout/page-back-button";

interface PageProps {
  params: Promise<{ workspaceId: string }>;
}

export const metadata = {
  title: "Dashboard | ARYX Orbit",
  description: "Workspace dashboard and analytics",
};

async function getDashboardData(workspaceId: string, userId: string) {
  const supabase = await createClient();

  // Get workspace boards
  const { data: boards } = await supabase
    .from("boards")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null);

  // Get all items
  const { data: items } = await supabase
    .from("board_items")
    .select(`
      id,
      name,
      assignee_id,
      due_date,
      created_at,
      updated_at,
      board_id,
      group_id
    `)
    .in("board_id", boards?.map((b) => b.id) || [])
    .is("deleted_at", null)
    .is("parent_id", null);

  // Get status cells
  const itemIds = items?.map((i) => i.id) || [];
  const { data: statusCells } = await supabase
    .from("item_cells")
    .select(`
      item_id,
      value,
      column:board_columns!inner (
        id,
        type,
        config
      )
    `)
    .in("item_id", itemIds)
    .eq("board_columns.type", "status");

  // Get workspace members
  const { data: members } = await supabase
    .from("workspace_memberships")
    .select(`
      user_id,
      role,
      profile:profiles (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  // Get recent activity
  const { data: recentActivity } = await supabase
    .from("activity_log")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(20);

  // Transform data to match expected types
  const transformedStatusCells = (statusCells || []).map((cell: any) => ({
    ...cell,
    column: Array.isArray(cell.column) ? cell.column[0] : cell.column,
  }));

  const transformedMembers = (members || []).map((m: any) => ({
    ...m,
    profile: Array.isArray(m.profile) ? m.profile[0] : m.profile,
  }));

  return {
    boards: boards || [],
    items: items || [],
    statusCells: transformedStatusCells,
    members: transformedMembers,
    recentActivity: recentActivity || [],
  };
}

export default async function DashboardPage(props: PageProps) {
  const params = await props.params;
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const { workspaceId } = params;
  const data = await getDashboardData(workspaceId, user.id);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <PageBackBar />
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <DashboardContent workspaceId={workspaceId} initialData={data} />
      </Suspense>
    </div>
  );
}
