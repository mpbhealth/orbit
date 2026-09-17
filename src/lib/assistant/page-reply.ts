import { getLesson, lessonIdForPath } from "@/lib/learn";
import { lessonPath } from "@/lib/nav/routes";
import type { AssistantTurnContext } from "./context";

export function formatOrbitPageReply(ctx: AssistantTurnContext): {
  text: string;
  href?: string;
  label?: string;
} {
  const id = lessonIdForPath(ctx.pathname || "/") || "";
  const lesson = id ? getLesson(id) : undefined;
  if (!lesson) {
    return {
      text: "I don't have a lesson for this page yet. Ask about overdue work, My Work, or a board by name.",
    };
  }
  const steps = lesson.steps
    .slice(0, 4)
    .map((step, index) => `${index + 1}. ${step.title} — ${step.body}`)
    .join("\n");
  return {
    text: `${lesson.title}. ${lesson.summary}\n${steps}`,
    href: lessonPath(lesson.id),
    label: "Open lesson",
  };
}
