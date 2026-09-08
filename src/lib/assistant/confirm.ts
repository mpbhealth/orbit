export const GATED_TOOLS = [
  "send_channel_message",
  "send_notification_email",
  "draft_mailbox_email",
] as const;

export type GatedToolName = (typeof GATED_TOOLS)[number];

export function isGatedTool(name: string): name is GatedToolName {
  return (GATED_TOOLS as readonly string[]).includes(name);
}

export type ConfirmationProposal = {
  needsConfirmation: true;
  tool: GatedToolName;
  title: string;
  summary: string;
  args: Record<string, unknown>;
};

export function proposal(
  tool: GatedToolName,
  title: string,
  summary: string,
  args: Record<string, unknown>
): ConfirmationProposal {
  return { needsConfirmation: true, tool, title, summary, args };
}
