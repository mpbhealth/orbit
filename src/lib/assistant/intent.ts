export type WorkAskBucket = "overdue" | "today" | "upcoming" | "all";

export type AssistantIntent =
  | { kind: "my_work"; bucket: WorkAskBucket }
  | { kind: "explain_page" }
  | { kind: "open" };

const MUTATION =
  /\b(create|add|make|update|mark|assign|delete|send|draft|rename|comment|move|write)\b/i;

export function classifyAssistantIntent(text: string): AssistantIntent {
  const q = text.trim();
  if (!q) return { kind: "open" };
  if (MUTATION.test(q)) return { kind: "open" };

  if (/\boverdue\b/i.test(q) || /\bpast[-\s]?due\b/i.test(q) || /\blate tasks?\b/i.test(q)) {
    return { kind: "my_work", bucket: "overdue" };
  }
  if (/\bdue today\b/i.test(q) || /\btoday'?s (tasks?|items?|work)\b/i.test(q)) {
    return { kind: "my_work", bucket: "today" };
  }
  if (/\bupcoming\b/i.test(q) && /\b(tasks?|items?|work|due)\b/i.test(q)) {
    return { kind: "my_work", bucket: "upcoming" };
  }
  if (/\b(my work|assigned to me|on my plate|my tasks|my items)\b/i.test(q)) {
    return { kind: "my_work", bucket: "all" };
  }
  if (/\b(this page|on this page|where am i|explain this)\b/i.test(q)) {
    return { kind: "explain_page" };
  }
  return { kind: "open" };
}

export function resolveTodayKey(input?: string): string {
  if (input && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  return new Date().toISOString().slice(0, 10);
}

export function localTodayKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
