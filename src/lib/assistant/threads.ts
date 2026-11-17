import type { UIMessage } from "ai";
import type { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";

export async function ensureAssistantThread(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  workspaceId: string;
  userId: string;
  threadId?: string;
  title?: string;
}): Promise<string> {
  if (input.threadId) {
    const { data } = await input.supabase
      .from("assistant_threads")
      .select("id")
      .eq("id", input.threadId)
      .eq("user_id", input.userId)
      .eq("workspace_id", input.workspaceId)
      .maybeSingle();
    if (data?.id) return data.id;
  }

  const { data, error } = await input.supabase
    .from("assistant_threads")
    .insert({
      workspace_id: input.workspaceId,
      user_id: input.userId,
      title: input.title || "ARYX Navigator",
    })
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Could not create thread");
  }
  return data.id;
}

export async function persistAssistantTurn(input: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  threadId: string;
  messages: UIMessage[];
}) {
  const lastUser = [...input.messages].reverse().find((m) => m.role === "user");
  const lastAssistant = [...input.messages].reverse().find((m) => m.role === "assistant");

  const rows = [lastUser, lastAssistant].filter(Boolean).map((message) => ({
    thread_id: input.threadId,
    role: message!.role,
    parts: (message!.parts || []) as unknown as Json,
  }));

  if (rows.length) {
    await input.supabase.from("assistant_messages").insert(rows);
  }

  await input.supabase
    .from("assistant_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", input.threadId);
}
