import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { resolveAppSecret } from "@/lib/workspace/app-secrets";

export async function getAssistantModel(workspaceId?: string) {
  const openaiKey = await resolveAppSecret(workspaceId, "openai_api_key");
  if (openaiKey) {
    const openai = createOpenAI({ apiKey: openaiKey });
    return {
      model: openai(process.env.OPENAI_MODEL || "gpt-4.1"),
      name: process.env.OPENAI_MODEL || "gpt-4.1",
    };
  }

  const geminiKey = await resolveAppSecret(workspaceId, "gemini_api_key");
  if (geminiKey) {
    const google = createGoogleGenerativeAI({
      apiKey: geminiKey,
    });
    return {
      model: google(process.env.GEMINI_MODEL || "gemini-2.0-flash"),
      name: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    };
  }

  return null;
}
