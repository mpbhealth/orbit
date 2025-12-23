import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Dynamic import for Google AI - may not be installed in all environments
let GoogleGenerativeAI: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  GoogleGenerativeAI = require("@google/generative-ai").GoogleGenerativeAI;
} catch {
  // Package not installed - AI features will be disabled
  GoogleGenerativeAI = null;
}

/**
 * Daily Digest API - Generates and sends AI-powered morning briefings
 * 
 * This endpoint is designed to be called by:
 * 1. Vercel Cron (daily at configured time)
 * 2. Manual trigger from Station UI
 * 
 * POST /api/orbit/daily-digest
 * Body: { userId?: string, workspaceId?: string, sendEmail?: boolean }
 * 
 * GET /api/orbit/daily-digest?userId=xxx&workspaceId=xxx (for preview)
 */

// Initialize Supabase admin client
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// Initialize Gemini (only if package is available)
const genAI = GoogleGenerativeAI ? new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || "") : null;

interface DigestData {
  userId: string;
  workspaceId: string;
  date: string;
  summary: string;
  yesterdaySummary?: string;
  priorities: DigestPriority[];
  riskItems: DigestRisk[];
  suggestedFocusBlocks: FocusBlock[];
  teamUpdates?: TeamUpdate[];
  metrics?: DigestMetrics;
}

interface DigestPriority {
  id: string;
  name: string;
  boardName: string;
  dueDate?: string;
  urgency: "critical" | "high" | "medium" | "low";
  reason: string;
}

interface DigestRisk {
  id: string;
  type: "overdue" | "blocked" | "stale" | "sla_risk";
  name: string;
  reason: string;
  suggestedAction?: string;
}

interface FocusBlock {
  startTime: string;
  duration: number;
  task: string;
  reason: string;
}

interface TeamUpdate {
  userId: string;
  userName: string;
  completedCount: number;
  blockedCount: number;
}

interface DigestMetrics {
  completedYesterday: number;
  newTasks: number;
  overdueCount: number;
  upcomingThisWeek: number;
}

// ============================================================================
// GET - Preview digest for a user
// ============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  const workspaceId = searchParams.get("workspaceId");

  if (!userId || !workspaceId) {
    return NextResponse.json(
      { error: "userId and workspaceId are required" },
      { status: 400 }
    );
  }

  try {
    const digest = await generateDigest(userId, workspaceId);
    return NextResponse.json({ success: true, digest });
  } catch (error) {
    console.error("Failed to generate digest:", error);
    return NextResponse.json(
      { error: "Failed to generate digest", details: String(error) },
      { status: 500 }
    );
  }
}

// ============================================================================
// POST - Generate and optionally send digest
// ============================================================================

export async function POST(request: NextRequest) {
  // Verify cron secret for automated calls
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  
  // Allow cron calls or authenticated requests
  const isCronCall = cronSecret && authHeader === `Bearer ${cronSecret}`;
  
  try {
    const body = await request.json().catch(() => ({}));
    const { userId, workspaceId, sendEmail = false } = body;

    // If specific user/workspace provided, generate single digest
    if (userId && workspaceId) {
      const digest = await generateDigest(userId, workspaceId);
      
      if (sendEmail) {
        await sendDigestEmail(digest);
      }

      // Store digest in user's station
      await storeDigestInStation(digest);

      return NextResponse.json({ success: true, digest });
    }

    // Cron mode: generate digests for all active users
    if (isCronCall) {
      const results = await generateAllDigests();
      return NextResponse.json({ 
        success: true, 
        message: `Generated ${results.success} digests, ${results.failed} failed`,
        results 
      });
    }

    return NextResponse.json(
      { error: "userId and workspaceId required for non-cron calls" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Daily digest error:", error);
    return NextResponse.json(
      { error: "Failed to process digest request" },
      { status: 500 }
    );
  }
}

// ============================================================================
// GENERATE DIGEST FOR USER
// ============================================================================

async function generateDigest(userId: string, workspaceId: string): Promise<DigestData> {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Fetch user's assigned tasks
  const { data: tasks } = await supabaseAdmin
    .from("board_items")
    .select(`
      id,
      name,
      due_date,
      column_values,
      created_at,
      updated_at,
      board:boards!inner (
        id,
        name,
        workspace_id
      )
    `)
    .eq("assignee_id", userId)
    .eq("boards.workspace_id", workspaceId)
    .is("deleted_at", null)
    .order("due_date", { ascending: true, nullsFirst: false });

  // Fetch items completed yesterday
  const { data: completedYesterday } = await supabaseAdmin
    .from("board_item_activity")
    .select("item_id")
    .eq("user_id", userId)
    .gte("created_at", yesterday.toISOString())
    .lt("created_at", today.toISOString())
    .eq("activity_type", "status_change");

  // Categorize tasks
  const overdueTasks: any[] = [];
  const dueTodayTasks: any[] = [];
  const upcomingTasks: any[] = [];
  const blockedTasks: any[] = [];
  const staleTasks: any[] = [];

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  tasks?.forEach((task: any) => {
    const dueDate = task.due_date ? new Date(task.due_date) : null;
    const updatedAt = new Date(task.updated_at);
    const status = task.column_values?.status;

    if (status === "blocked") {
      blockedTasks.push(task);
    } else if (updatedAt < sevenDaysAgo && status !== "done") {
      staleTasks.push(task);
    }

    if (dueDate) {
      if (dueDate < today && status !== "done") {
        overdueTasks.push(task);
      } else if (dueDate.toDateString() === today.toDateString()) {
        dueTodayTasks.push(task);
      } else if (dueDate > today) {
        upcomingTasks.push(task);
      }
    }
  });

  // Build priorities list
  const priorities: DigestPriority[] = [
    ...overdueTasks.slice(0, 3).map((t: any) => ({
      id: t.id,
      name: t.name,
      boardName: t.board?.name || "Board",
      dueDate: t.due_date,
      urgency: "critical" as const,
      reason: "Overdue task requires immediate attention",
    })),
    ...dueTodayTasks.slice(0, 3).map((t: any) => ({
      id: t.id,
      name: t.name,
      boardName: t.board?.name || "Board",
      dueDate: t.due_date,
      urgency: "high" as const,
      reason: "Due today",
    })),
    ...blockedTasks.slice(0, 2).map((t: any) => ({
      id: t.id,
      name: t.name,
      boardName: t.board?.name || "Board",
      dueDate: t.due_date,
      urgency: "high" as const,
      reason: "Blocked - needs unblocking",
    })),
  ];

  // Build risk items
  const riskItems: DigestRisk[] = [
    ...overdueTasks.map((t: any) => ({
      id: t.id,
      type: "overdue" as const,
      name: t.name,
      reason: `Was due ${formatDaysAgo(t.due_date)}`,
      suggestedAction: "Update deadline or mark as done",
    })),
    ...blockedTasks.map((t: any) => ({
      id: t.id,
      type: "blocked" as const,
      name: t.name,
      reason: "Task is marked as blocked",
      suggestedAction: "Identify blocker and escalate if needed",
    })),
    ...staleTasks.slice(0, 3).map((t: any) => ({
      id: t.id,
      type: "stale" as const,
      name: t.name,
      reason: `No updates for ${Math.floor((Date.now() - new Date(t.updated_at).getTime()) / 86400000)} days`,
      suggestedAction: "Update status or close if no longer relevant",
    })),
  ];

  // Generate suggested focus blocks based on task load
  const focusBlocks: FocusBlock[] = [];
  if (overdueTasks.length > 0) {
    focusBlocks.push({
      startTime: "09:00",
      duration: 90,
      task: "Clear overdue items",
      reason: `${overdueTasks.length} overdue task(s) need attention`,
    });
  }
  if (dueTodayTasks.length > 0) {
    focusBlocks.push({
      startTime: "11:00",
      duration: 60,
      task: `Complete "${dueTodayTasks[0]?.name}"`,
      reason: "Due today - high priority",
    });
  }
  if (blockedTasks.length > 0) {
    focusBlocks.push({
      startTime: "14:00",
      duration: 30,
      task: "Unblock stuck items",
      reason: `${blockedTasks.length} blocked item(s) need resolution`,
    });
  }

  // Calculate metrics
  const metrics: DigestMetrics = {
    completedYesterday: completedYesterday?.length || 0,
    newTasks: tasks?.filter((t: any) => 
      new Date(t.created_at) >= yesterday
    ).length || 0,
    overdueCount: overdueTasks.length,
    upcomingThisWeek: upcomingTasks.filter((t: any) => {
      const due = new Date(t.due_date);
      const weekFromNow = new Date();
      weekFromNow.setDate(weekFromNow.getDate() + 7);
      return due <= weekFromNow;
    }).length,
  };

  // Generate AI summary
  const summary = await generateAISummary({
    priorities,
    riskItems,
    metrics,
    focusBlocks,
  });

  return {
    userId,
    workspaceId,
    date: today.toISOString(),
    summary,
    priorities,
    riskItems,
    suggestedFocusBlocks: focusBlocks,
    metrics,
  };
}

// ============================================================================
// AI SUMMARY GENERATION
// ============================================================================

async function generateAISummary(data: {
  priorities: DigestPriority[];
  riskItems: DigestRisk[];
  metrics: DigestMetrics;
  focusBlocks: FocusBlock[];
}): Promise<string> {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = `You are an executive assistant creating a morning briefing. 
Based on the following data, write a concise 2-3 sentence summary that:
1. Highlights the most important thing to focus on today
2. Mentions any risks or blockers
3. Gives an encouraging but professional tone

Data:
- ${data.priorities.length} priority items (${data.priorities.filter(p => p.urgency === "critical").length} critical)
- ${data.riskItems.length} risk items (${data.riskItems.filter(r => r.type === "overdue").length} overdue)
- Yesterday: ${data.metrics.completedYesterday} completed
- Overdue: ${data.metrics.overdueCount}
- Due this week: ${data.metrics.upcomingThisWeek}

Top priority: ${data.priorities[0]?.name || "No specific priority"}
Main risk: ${data.riskItems[0]?.reason || "No major risks"}

Write only the summary, no headers or formatting:`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return text.trim();
  } catch (error) {
    console.error("AI summary generation failed:", error);
    
    // Fallback summary
    const criticalCount = data.priorities.filter(p => p.urgency === "critical").length;
    if (criticalCount > 0) {
      return `You have ${criticalCount} critical item(s) requiring immediate attention. ${data.riskItems.length > 0 ? `Watch out for ${data.riskItems.length} risk item(s).` : ""} Focus on clearing blockers first to keep momentum.`;
    }
    return `You have ${data.priorities.length} priorities for today. ${data.metrics.completedYesterday > 0 ? `Great progress yesterday with ${data.metrics.completedYesterday} items completed!` : ""} Stay focused and you've got this.`;
  }
}

// ============================================================================
// STORE DIGEST IN STATION
// ============================================================================

async function storeDigestInStation(digest: DigestData): Promise<void> {
  await supabaseAdmin
    .from("user_stations")
    .update({
      last_briefing_at: digest.date,
      last_briefing_data: digest,
    })
    .eq("user_id", digest.userId)
    .eq("workspace_id", digest.workspaceId);
}

// ============================================================================
// SEND DIGEST EMAIL (placeholder - integrate with Resend/SendGrid)
// ============================================================================

async function sendDigestEmail(digest: DigestData): Promise<void> {
  // TODO: Implement email sending with Resend or SendGrid
  console.log("Would send digest email to user:", digest.userId);
  
  // Example Resend integration:
  // const resend = new Resend(process.env.RESEND_API_KEY);
  // await resend.emails.send({
  //   from: "orbit@mpb.health",
  //   to: userEmail,
  //   subject: `Your Daily Briefing - ${new Date().toLocaleDateString()}`,
  //   html: generateEmailHTML(digest),
  // });
}

// ============================================================================
// GENERATE ALL DIGESTS (for cron)
// ============================================================================

async function generateAllDigests(): Promise<{ success: number; failed: number }> {
  let success = 0;
  let failed = 0;

  // Get all active stations with users who want digests
  const { data: stations } = await supabaseAdmin
    .from("user_stations")
    .select("user_id, workspace_id, briefing_config")
    .not("briefing_config", "is", null);

  for (const station of stations || []) {
    const config = station.briefing_config as any;
    if (config?.aiSummaryEnabled !== false) {
      try {
        const digest = await generateDigest(station.user_id, station.workspace_id);
        await storeDigestInStation(digest);
        success++;
      } catch (error) {
        console.error(`Failed to generate digest for user ${station.user_id}:`, error);
        failed++;
      }
    }
  }

  return { success, failed };
}

// ============================================================================
// HELPERS
// ============================================================================

function formatDaysAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const daysAgo = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (daysAgo === 1) return "yesterday";
  if (daysAgo < 7) return `${daysAgo} days ago`;
  if (daysAgo < 14) return "last week";
  return `${Math.floor(daysAgo / 7)} weeks ago`;
}

