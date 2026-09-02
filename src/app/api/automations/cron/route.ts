import { NextRequest, NextResponse } from "next/server";
import { assertCron } from "@/lib/auth/cron";
import {
  processDueApproachingAutomations,
  processOverdueEscalations,
} from "@/lib/automations/engine";
import { processDueSoonNotifications } from "@/lib/jobs/due-soon";

async function runCronJobs() {
  await processDueApproachingAutomations();
  await processOverdueEscalations();
  const dueSoon = await processDueSoonNotifications();

  return {
    due_approaching: true,
    overdue_escalation: true,
    due_soon: dueSoon.count,
  };
}

export async function GET(request: NextRequest) {
  const unauthorized = assertCron(request);
  if (unauthorized) return unauthorized;

  try {
    const processed = await runCronJobs();
    return NextResponse.json({
      success: true,
      processed,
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

export async function POST(request: NextRequest) {
  return GET(request);
}
