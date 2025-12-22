import { Suspense } from "react";
import { getUser, createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CalendarContent } from "./CalendarContent";
import { Loader2 } from "lucide-react";

interface PageProps {
  params: { workspaceId: string };
}

export const metadata = {
  title: "Calendar | MPB Orbit",
  description: "Timeline and calendar view",
};

async function getCalendarData(workspaceId: string) {
  const supabase = await createClient();

  // Get workspace boards
  const { data: boards } = await supabase
    .from("boards")
    .select("id, name")
    .eq("workspace_id", workspaceId)
    .is("deleted_at", null);

  // Get all items with dates
  const { data: items } = await supabase
    .from("board_items")
    .select(`
      id,
      name,
      assignee_id,
      due_date,
      start_date,
      created_at,
      board_id,
      group:board_groups!inner (
        id,
        name,
        color
      ),
      board:boards!inner (
        id,
        name
      )
    `)
    .in("board_id", boards?.map((b) => b.id) || [])
    .is("deleted_at", null)
    .is("parent_id", null)
    .not("due_date", "is", null)
    .order("due_date", { ascending: true });

  // Get status cells
  const itemIds = items?.map((i) => i.id) || [];
  const { data: statusCells } = await supabase
    .from("item_cells")
    .select(`
      item_id,
      value,
      column:board_columns!inner (type)
    `)
    .in("item_id", itemIds)
    .eq("board_columns.type", "status");

  // Get members
  const { data: members } = await supabase
    .from("workspace_memberships")
    .select(`
      user_id,
      profile:profiles (
        id,
        full_name,
        avatar_url
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("status", "active");

  return {
    boards: boards || [],
    items: items || [],
    statusCells: statusCells || [],
    members: members || [],
  };
}

export default async function CalendarPage({ params }: PageProps) {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const { workspaceId } = params;
  const data = await getCalendarData(workspaceId);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <CalendarContent workspaceId={workspaceId} initialData={data} />
      </Suspense>
    </div>
  );
}

