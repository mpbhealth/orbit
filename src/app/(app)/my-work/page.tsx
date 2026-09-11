import { Suspense } from "react";
import { getUser, createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { MyWorkContent } from "./MyWorkContent";
import { Loader2 } from "lucide-react";
import { PageBackBar } from "@/components/layout/page-back-button";

export const metadata = {
  title: "My Work | ARYX Orbit",
  description: "View all your tasks, mentions, and focus items",
};

async function getMyWorkData(userId: string) {
  const supabase = await createClient();

  // Get items assigned to user
  const { data: assignedItems } = await supabase
    .from("board_items")
    .select(`
      id,
      name,
      due_date,
      start_date,
      assignee_id,
      created_at,
      updated_at,
      board:boards!inner (
        id,
        name,
        workspace_id,
        workspace:workspaces!inner (
          id,
          name
        )
      ),
      group:board_groups!inner (
        id,
        name
      )
    `)
    .eq("assignee_id", userId)
    .is("deleted_at", null)
    .is("parent_id", null)
    .order("updated_at", { ascending: false })
    .limit(100);

  // Get unread notifications
  const { data: notifications } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(50);

  // Get items with status cells to determine completion
  const itemIds = (assignedItems || []).map((i: any) => i.id);
  
  let statusCells: any[] = [];
  if (itemIds.length > 0) {
    const { data } = await supabase
      .from("item_cells")
      .select(`
        item_id,
        column_id,
        value,
        column:board_columns!inner (
          id,
          type,
          config
        )
      `)
      .in("item_id", itemIds)
      .eq("board_columns.type", "status");
    
    statusCells = data || [];
  }

  // Transform data to match expected types (Supabase returns arrays for joins)
  const transformedItems = (assignedItems || []).map((item: any) => ({
    ...item,
    board: Array.isArray(item.board) ? item.board[0] : item.board,
    group: Array.isArray(item.group) ? item.group[0] : item.group,
  })).map((item: any) => ({
    ...item,
    board: {
      ...item.board,
      workspace: Array.isArray(item.board?.workspace) ? item.board.workspace[0] : item.board?.workspace,
    },
  }));

  return {
    items: transformedItems,
    notifications: notifications || [],
    statusCells,
  };
}

export default async function MyWorkPage() {
  const user = await getUser();

  if (!user) {
    redirect("/login");
  }

  const data = await getMyWorkData(user.id);

  return (
    <div className="flex flex-col h-full">
      <PageBackBar />
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <MyWorkContent initialData={data} userId={user.id} />
      </Suspense>
    </div>
  );
}

