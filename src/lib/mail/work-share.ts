export type MailWorkAction = "share" | "invite" | "assign";
export type MailWorkTargetType = "item" | "board";

export function mailWorkNoun(targetType: MailWorkTargetType): "task" | "board" {
  return targetType === "item" ? "task" : "board";
}

export function shareMailSubject(targetType: MailWorkTargetType, name: string): string {
  return `Shared with you: ${name}`;
}

export function shareMailBody(input: {
  targetType: MailWorkTargetType;
  name: string;
  url: string;
  fromName: string;
}): string {
  const noun = mailWorkNoun(input.targetType);
  return [
    `${input.fromName} shared the ${noun} “${input.name}” with you.`,
    "",
    "Open it in Orbit:",
    input.url,
  ].join("\n");
}
