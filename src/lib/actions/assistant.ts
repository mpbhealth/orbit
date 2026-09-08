"use server";

import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { executeConfirmedTool } from "@/lib/assistant";
import { createAdminClient } from "@/lib/supabase/server";
import type { ActionResult } from "./workspaces";
import type { Json } from "@/types/database.types";

export async function confirmAssistantAction(input: {
  workspaceId: string;
  tool: string;
  args: Record<string, unknown>;
}): Promise<ActionResult<unknown>> {
  const access = await requireWorkspaceMember(input.workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const result = await executeConfirmedTool(
    {
      workspaceId: input.workspaceId,
      userId: access.user.id,
      role: access.role,
      supabase: access.supabase,
    },
    input.tool,
    { ...input.args, confirmed: true }
  );

  const admin = await createAdminClient();
  await admin.from("ai_runs").insert({
    workspace_id: input.workspaceId,
    user_id: access.user.id,
    action: "chat_tool",
    entity_type: input.tool,
    input: input.args as Json,
    output: result as Json,
    status: "success",
    model: "assistant",
    confirmed_by: access.user.id,
    confirmed_at: new Date().toISOString(),
    metadata: { confirmed: true },
  });

  return { success: true, data: result };
}
