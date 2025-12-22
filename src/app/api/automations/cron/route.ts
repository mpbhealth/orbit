import { NextRequest, NextResponse } from "next/server";
import { checkDueDateAutomations } from "@/lib/automations/engine";

/**
 * GET /api/automations/cron
 * Cron job endpoint for time-based automations
 * 
 * This endpoint is called by Vercel Cron or similar scheduler
 * to check for due date approaching items
 */
export async function GET(request: NextRequest) {
  try {
    // Verify cron secret in production
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;
    
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log("Running automation cron job...");
    
    await checkDueDateAutomations();
    
    console.log("Automation cron job completed");

    return NextResponse.json({ 
      success: true, 
      timestamp: new Date().toISOString() 
    });
  } catch (error) {
    console.error("Error in automation cron:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Also support POST for manual triggering
export async function POST(request: NextRequest) {
  return GET(request);
}

