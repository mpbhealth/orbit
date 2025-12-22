import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { evaluateAutomation, executeAutomation, AutomationRule } from "@/lib/automations/engine";

/**
 * POST /api/automations/evaluate
 * 
 * Event-driven automation evaluation endpoint
 * Called when relevant events occur (status change, item created, etc.)
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const adminClient = await createAdminClient();

  // Get current user (for events from authenticated context)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  try {
    const body = await request.json();
    const { event, workspaceId, boardId, itemId, oldValue, newValue, channelId, messageId } = body;

    if (!event || !workspaceId) {
      return NextResponse.json({ error: "Missing event or workspaceId" }, { status: 400 });
    }

    // Get applicable automation rules
    const { data: rules, error } = await adminClient
      .from("automation_rules")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("is_enabled", true);

    if (error || !rules) {
      return NextResponse.json({ error: "Failed to fetch rules" }, { status: 500 });
    }

    // Filter rules by board if specified
    const applicableRules = rules.filter((rule) => {
      if (rule.board_id && boardId && rule.board_id !== boardId) {
        return false;
      }
      return true;
    });

    const results = [];

    // Evaluate and execute each rule
    for (const rule of applicableRules) {
      const automationRule = {
        ...rule,
        trigger: rule.trigger as any,
        conditions: (rule.conditions || []) as any[],
        actions: (rule.actions || []) as any[],
      } as AutomationRule;

      const shouldRun = await evaluateAutomation(automationRule, {
        type: event,
        itemId,
        oldValue,
        newValue,
        userId: user?.id,
        channelId,
        messageId,
      });

      if (shouldRun) {
        const result = await executeAutomation(automationRule, {
          itemId,
          userId: user?.id,
          channelId,
          messageId,
        });

        results.push({
          ruleId: rule.id,
          ruleName: rule.name,
          ...result,
        });
      }
    }

    return NextResponse.json({
      success: true,
      rulesEvaluated: applicableRules.length,
      rulesExecuted: results.filter((r) => r.success).length,
      results,
    });
  } catch (error) {
    console.error("Automation evaluation error:", error);
    return NextResponse.json(
      { error: "Evaluation failed", details: error instanceof Error ? error.message : "Unknown" },
      { status: 500 }
    );
  }
}
