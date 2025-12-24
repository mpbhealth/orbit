import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { rateLimit, RATE_LIMIT_CONFIGS } from "@/lib/utils/rate-limit";

// AI action types
type AIAction =
  | "summarize"
  | "daily-digest"
  | "generate-tasks"
  | "risk-radar"
  | "automation-from-english"
  | "rewrite";

interface AIRequest {
  action: AIAction;
  prompt: string;
  workspaceId?: string;
  entityType?: string;
  entityId?: string;
}

/**
 * POST /api/ai/copilot
 * 
 * AI Copilot endpoint using Google Gemini
 * Requires GOOGLE_GEMINI_API_KEY env var
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const adminClient = await createAdminClient();

  // Get current user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  // Apply rate limiting (AI endpoints are more expensive)
  const rateLimitResponse = rateLimit(request, RATE_LIMIT_CONFIGS.ai, user.id);
  if (rateLimitResponse) {
    return rateLimitResponse;
  }

  try {
    const body: AIRequest = await request.json();
    const { action, prompt, workspaceId, entityType, entityId } = body;

    if (!action || !prompt) {
      return NextResponse.json(
        { error: "Missing action or prompt" },
        { status: 400 }
      );
    }

    // Log the AI run
    const startTime = Date.now();
    let runData: { id: string } | null = null;
    
    if (workspaceId) {
      const result = await adminClient
        .from("ai_runs")
        .insert({
          workspace_id: workspaceId,
          user_id: user.id,
          action: action.replace("-", "_") as any,
          entity_type: entityType || null,
          entity_id: entityId || null,
          input: { prompt },
          status: "running",
        })
        .select("id")
        .single();
      
      runData = result.data;
    }

    // Generate the system prompt based on action
    const systemPrompt = getSystemPrompt(action);
    
    // Call Gemini API
    const result = await callGemini(systemPrompt, prompt);

    // Update the AI run with results
    if (runData) {
      await adminClient
        .from("ai_runs")
        .update({
          output: { result },
          status: "success",
          duration_ms: Date.now() - startTime,
        })
        .eq("id", runData.id);
    }

    return NextResponse.json({ result });
  } catch (error) {
    console.error("AI Copilot error:", error);
    return NextResponse.json(
      { error: "AI request failed" },
      { status: 500 }
    );
  }
}

function getSystemPrompt(action: AIAction): string {
  switch (action) {
    case "summarize":
      return `You are an expert at summarizing project discussions and activity. 
Provide a clear, concise summary that highlights:
- Key decisions made
- Action items identified
- Important updates
- Any blockers or concerns raised
Format the summary in bullet points.`;

    case "daily-digest":
      return `You are a project management assistant creating a daily digest.
Summarize the day's activity including:
- Tasks completed
- New tasks created
- Upcoming deadlines
- Team updates and discussions
Keep it brief and actionable.`;

    case "generate-tasks":
      return `You are a task extraction specialist.
From the provided text, identify and list distinct tasks.
For each task:
- Write a clear, actionable task name
- Suggest a priority (high/medium/low)
- Identify any dependencies
Output as a JSON array: [{ "name": "...", "priority": "...", "dependencies": [] }]`;

    case "risk-radar":
      return `You are a project risk analyst.
Analyze the project information and identify:
- Overdue or at-risk items
- Bottlenecks and blockers
- Resource constraints
- Dependencies that could cause delays
Prioritize by severity and suggest mitigations.`;

    case "automation-from-english":
      return `You are an automation rule builder.
Convert the plain English description into a JSON automation rule with:
- trigger: { type, config }
- conditions: [{ field, operator, value }]
- actions: [{ type, config }]

Available triggers: status_change, due_approaching, item_created, assignee_changed
Available actions: assign_user, set_due_date, post_comment, notify, move_group, set_column

Output ONLY valid JSON, no explanation.`;

    case "rewrite":
      return `You are a professional communication specialist.
Rewrite the provided text to be:
- Clear and professional
- Appropriately formal
- Concise but complete
- Positive and constructive
Maintain the original meaning while improving clarity and tone.`;

    default:
      return "You are a helpful project management assistant.";
  }
}

async function callGemini(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
  
  if (!apiKey) {
    // Fallback response when API key is not configured
    return generateFallbackResponse(userPrompt);
  }

  const model = process.env.GEMINI_MODEL || "gemini-pro";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: `${systemPrompt}\n\nUser request: ${userPrompt}` }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
      },
      safetySettings: [
        {
          category: "HARM_CATEGORY_HARASSMENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_HATE_SPEECH",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        }
      ]
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.statusText}`);
  }

  const data = await response.json();
  
  if (data.candidates?.[0]?.content?.parts?.[0]?.text) {
    return data.candidates[0].content.parts[0].text;
  }

  throw new Error("No response from Gemini");
}

function generateFallbackResponse(prompt: string): string {
  // Provide a helpful fallback when API key is not configured
  return `🤖 AI Copilot Demo Mode

To enable full AI capabilities, configure your GOOGLE_GEMINI_API_KEY environment variable.

For now, here's a sample response to your request:
"${prompt.substring(0, 100)}${prompt.length > 100 ? '...' : ''}"

Sample tasks that could be generated:
• Review and prioritize incoming requests
• Schedule team sync meeting
• Update project documentation
• Follow up on pending items

To get your Gemini API key:
1. Visit https://makersuite.google.com/app/apikey
2. Create a new API key
3. Add it to your .env.local file as GOOGLE_GEMINI_API_KEY`;
}

