import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";

export function getAssistantModel() {
  if (process.env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
    return {
      model: openai(process.env.OPENAI_MODEL || "gpt-4.1"),
      name: process.env.OPENAI_MODEL || "gpt-4.1",
    };
  }

  if (process.env.GOOGLE_GEMINI_API_KEY) {
    const google = createGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_GEMINI_API_KEY,
    });
    return {
      model: google(process.env.GEMINI_MODEL || "gemini-2.0-flash"),
      name: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    };
  }

  return null;
}
