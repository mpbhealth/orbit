import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { addDays, startOfDay, endOfDay } from "date-fns";
import type { Database } from "@/types/database.types";

/**
 * API Route: Check for items due within 24 hours and create notifications
 * This should be called by a cron job (e.g., Vercel Cron, Netlify Scheduled Functions)
 * 
 * Headers required:
 * - Authorization: Bearer {CRON_SECRET}
 */
export async function GET(request: Request) {
  // Verify cron secret
  const authHeader = request.headers.get("Authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Create admin client
    const supabase = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Find items due within the next 24 hours
    const tomorrow = addDays(new Date(), 1);
    const today = new Date();

    const { data: items, error: itemsError } = await supabase
      .from("board_items")
      .select(`
        id,
        name,
        due_date,
        assignee_id,
        board:boards (
          id,
          name,
          workspace_id
        )
      `)
      .gte("due_date", startOfDay(today).toISOString().split("T")[0])
      .lte("due_date", endOfDay(tomorrow).toISOString().split("T")[0])
      .not("assignee_id", "is", null);

    if (itemsError) {
      throw itemsError;
    }

    if (!items || items.length === 0) {
      return NextResponse.json({ message: "No items due soon", count: 0 });
    }

    // Create notifications for each item
    const notifications = items
      .filter((item) => item.assignee_id && item.board)
      .map((item) => {
        const board = item.board as { id: string; name: string; workspace_id: string };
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

    // Insert notifications (ignore duplicates)
    const { error: notifError } = await supabase
      .from("notifications")
      .insert(notifications);

    if (notifError) {
      // Ignore unique constraint violations (duplicate notifications)
      if (!notifError.message.includes("duplicate")) {
        throw notifError;
      }
    }

    return NextResponse.json({
      message: "Due date notifications sent",
      count: notifications.length,
    });
  } catch (error) {
    console.error("Error checking due dates:", error);
    return NextResponse.json(
      { error: "Failed to check due dates" },
      { status: 500 }
    );
  }
}

