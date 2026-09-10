import {
  ARYX_SUPPORT_SOURCE,
  SUPPORT_INTAKE_DEFAULT_URL,
  type SoftwareRequestFields,
  type SoftwareSupportPayload,
  type SupportTicketRef,
} from "./constants";

export type SupportIntakeConfig = {
  url: string;
  sourceId: string;
  secret: string;
};

export function readSupportIntakeConfig(
  env: Record<string, string | undefined> = process.env
): SupportIntakeConfig | null {
  const sourceId = env.SUPPORT_INTAKE_SOURCE_ID?.trim();
  const secret = env.SUPPORT_INTAKE_SECRET?.trim();
  if (!sourceId || !secret) {
    return null;
  }
  return {
    url: env.SUPPORT_INTAKE_URL?.trim() || SUPPORT_INTAKE_DEFAULT_URL,
    sourceId,
    secret,
  };
}

export function supportTicketFromMetadata(metadata: unknown): SupportTicketRef | null {
  const root = asRecord(metadata);
  const ticket = asRecord(root?.support_ticket) ?? root;
  const ticketId = readText(ticket?.ticket_id);
  const url = readText(ticket?.url);
  if (!ticketId || !url) return null;
  const rawNumber = ticket?.ticket_number;
  return {
    ticket_id: ticketId,
    ticket_number:
      typeof rawNumber === "number" || typeof rawNumber === "string" ? rawNumber : null,
    url,
  };
}

export function boardLooksLikeSoftwareSupport(input: {
  externalSource?: string | null;
  columnKeys?: string[];
}): boolean {
  if (input.externalSource === ARYX_SUPPORT_SOURCE) return true;
  const keys = new Set((input.columnKeys ?? []).map((key) => key.toLowerCase()));
  return keys.has("request_type") && keys.has("support_ticket");
}

export function shouldOpenSupportTicket(input: {
  externalSource?: string | null;
  columnKeys?: string[];
  assigneeId?: string | null;
  existingTicket?: SupportTicketRef | null;
  guestCreated?: boolean;
}): boolean {
  return (
    boardLooksLikeSoftwareSupport(input) &&
    Boolean(input.assigneeId) &&
    !input.existingTicket &&
    !input.guestCreated
  );
}

export function mergeSupportTicketMetadata(
  metadata: unknown,
  ticket: SupportTicketRef
): Record<string, unknown> {
  const current = asRecord(metadata) ?? {};
  return { ...current, support_ticket: ticket };
}

export function optionLabel(value: unknown, config: unknown): string {
  const optionId = readText(asRecord(value)?.optionId);
  if (!optionId) return readText(asRecord(value)?.value) || readText(value);
  const options = asRecord(config)?.options;
  if (!Array.isArray(options)) return optionId;
  const match = options.find((entry) => readText(asRecord(entry)?.id) === optionId);
  return readText(asRecord(match)?.label) || optionId;
}

export function textCell(value: unknown): string {
  return readText(asRecord(value)?.value) || readText(value);
}

export function buildSoftwareSupportPayload(input: {
  itemId: string;
  itemName: string;
  itemUrl?: string;
  requesterEmail: string;
  requesterName?: string;
  assigneeEmail?: string;
  priority?: string;
  requestType?: string;
  targetSystem?: string;
  department?: string;
  justification?: string;
  neededBy?: string;
}): SoftwareSupportPayload {
  const justification = input.justification?.trim() || "";
  const description = [justification, input.itemUrl].filter(Boolean).join("\n\n");
  const software_request: SoftwareRequestFields = {};
  if (input.requestType) software_request.subtype = input.requestType;
  if (input.targetSystem) software_request.target_system = input.targetSystem;
  if (input.department) software_request.department = input.department;
  if (justification) software_request.justification = justification;
  if (input.neededBy) software_request.needed_by = input.neededBy;

  return {
    subject: input.itemName.trim() || "Orbit software request",
    description,
    priority: (input.priority || "medium").toLowerCase(),
    requester_email: input.requesterEmail.trim().toLowerCase(),
    requester_name: input.requesterName?.trim() || undefined,
    assignee_email: input.assigneeEmail?.trim().toLowerCase() || undefined,
    software_request,
    source: {
      provider: "orbit",
      external_id: input.itemId,
      external_url: input.itemUrl,
    },
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readText(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" ? value.trim() : "";
}
