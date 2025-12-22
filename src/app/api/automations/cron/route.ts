import { NextRequest, NextResponse } from "next/server";
import { processDueApproachingAutomations, processOverdueEscalations } from "@/lib/automations/engine";

/**
 * POST /api/automations/cron
 * 
 * Cron endpoint for processing scheduled automations
 * Should be called by a cron service (e.g., Vercel Cron, GitHub Actions)
 * 
 * Security: Requires CRON_SECRET header
 */
export async function POST(request: NextRequest) {
  // Verify cron secret
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const jobType = body.type || "all";

  try {
    const results: Record<string, boolean> = {};

    if (jobType === "all" || jobType === "due_approaching") {
      await processDueApproachingAutomations();
      results.due_approaching = true;
    }

    if (jobType === "all" || jobType === "overdue_escalation") {
      await processOverdueEscalations();
      results.overdue_escalation = true;
    }

    return NextResponse.json({
      success: true,
      processed: results,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Cron job error:", error);
    return NextResponse.json(
      {
        error: "Cron job failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/automations/cron
 * 
 * Health check for cron endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: "ok",
    endpoint: "automations-cron",
    jobs: ["due_approaching", "overdue_escalation"],
  });
}
