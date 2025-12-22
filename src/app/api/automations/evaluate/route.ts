import { NextRequest, NextResponse } from "next/server";
import { evaluateAutomations, type TriggerEvent } from "@/lib/automations/engine";

/**
 * POST /api/automations/evaluate
 * Evaluate automations for a trigger event
 * 
 * This endpoint is called from server actions when items change
 * It should only be called server-side, not from the client
 */
export async function POST(request: NextRequest) {
  try {
    // Verify the request is from our server
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // In production, verify the token matches your internal secret
    const token = authHeader.slice(7);
    if (token !== process.env.INTERNAL_API_SECRET && process.env.INTERNAL_API_SECRET) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const body = await request.json();
    const event: TriggerEvent = {
      type: body.type,
      itemId: body.itemId,
      boardId: body.boardId,
      workspaceId: body.workspaceId,
      oldValue: body.oldValue,
      newValue: body.newValue,
    };

    // Validate required fields
    if (!event.type || !event.itemId || !event.boardId || !event.workspaceId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Evaluate automations asynchronously (don't block the response)
    evaluateAutomations(event).catch((error) => {
      console.error("Automation evaluation failed:", error);
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error in automation evaluate API:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

