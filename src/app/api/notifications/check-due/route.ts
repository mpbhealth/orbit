import { NextRequest, NextResponse } from "next/server";
import { assertCron } from "@/lib/auth/cron";
import { processDueSoonNotifications } from "@/lib/jobs/due-soon";

export async function GET(request: NextRequest) {
  const unauthorized = assertCron(request);
  if (unauthorized) return unauthorized;

  try {
    const result = await processDueSoonNotifications();
    return NextResponse.json({
      message: result.count === 0 ? "No items due soon" : "Due date notifications sent",
      count: result.count,
    });
  } catch (error) {
    console.error("Error checking due dates:", error);
    return NextResponse.json({ error: "Failed to check due dates" }, { status: 500 });
  }
}
