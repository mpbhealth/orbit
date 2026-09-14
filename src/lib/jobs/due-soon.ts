import { addDays, endOfDay, startOfDay } from "date-fns";
import { createAdminClient } from "@/lib/supabase/server";

export async function processDueSoonNotifications(): Promise<{ count: number }> {
  const supabase = await createAdminClient();
  const tomorrow = addDays(new Date(), 1);
  const today = new Date();

  const { data: items, error: itemsError } = await supabase
    .from("board_items")
    .select("id, name, due_date, assignee_id, board_id")
    .gte("due_date", startOfDay(today).toISOString().split("T")[0])
    .lte("due_date", endOfDay(tomorrow).toISOString().split("T")[0])
    .not("assignee_id", "is", null)
    .is("deleted_at", null);

  if (itemsError) {
    throw itemsError;
  }

  if (!items || items.length === 0) {
    return { count: 0 };
  }

  const boardIds = [...new Set(items.map((item) => item.board_id))];
  const { data: boards } = await supabase
    .from("boards")
    .select("id, name, workspace_id")
    .in("id", boardIds);

  const boardMap = new Map((boards || []).map((board) => [board.id, board]));

  const notifications = items
    .filter((item) => item.assignee_id && boardMap.has(item.board_id))
    .map((item) => {
      const board = boardMap.get(item.board_id)!;
      return {
        workspace_id: board.workspace_id,
        user_id: item.assignee_id!,
        type: "due_soon" as const,
        payload: {
          itemId: item.id,
          itemName: item.name,
          boardId: board.id,
          boardName: board.name,
          dueDate: item.due_date,
        },
      };
    });

  if (notifications.length === 0) {
    return { count: 0 };
  }

  const { error: notifError } = await supabase.from("notifications").insert(notifications);

  if (notifError && !notifError.message.includes("duplicate")) {
    throw notifError;
  }

  const { notifyDueSoonEmail } = await import("@/lib/mail/transactional");
  await Promise.allSettled(
    notifications.map((row) =>
      notifyDueSoonEmail({
        workspaceId: row.workspace_id,
        userId: row.user_id,
        itemId: String(row.payload.itemId),
        itemName: String(row.payload.itemName),
        boardId: String(row.payload.boardId),
        boardName: String(row.payload.boardName),
        dueDate: row.payload.dueDate ? String(row.payload.dueDate) : undefined,
      })
    )
  );

  return { count: notifications.length };
}
