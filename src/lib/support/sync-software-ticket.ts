import { createAdminClient } from "@/lib/supabase/server";
import { boardPath } from "@/lib/nav";
import type { Json } from "@/types/database.types";
import {
  ARYX_SUPPORT_SOURCE,
  SOFTWARE_DEV_COLUMN,
  type SoftwareSupportPayload,
  type SupportSyncResult,
  type SupportTicketRef,
} from "./constants";
import {
  buildSoftwareSupportPayload,
  mergeSupportTicketMetadata,
  optionLabel,
  readSupportIntakeConfig,
  shouldOpenSupportTicket,
  supportTicketFromMetadata,
  textCell,
  type SupportIntakeConfig,
} from "./software-ticket";

type SupportColumn = {
  id: string;
  key: string;
  name: string;
  type: string;
  config: Record<string, unknown> | null;
};

/**
 * Open an ARYX Support ticket the first time a Software Development item is assigned.
 * Never throws — ticket create must not fail the Orbit write.
 */
export async function syncSoftwareSupportTicket(itemId: string): Promise<SupportSyncResult> {
  try {
    return await syncSoftwareSupportTicketInner(itemId);
  } catch (error) {
    console.error("[syncSoftwareSupportTicket]", error);
    return { status: "failed", reason: "Ticket create failed" };
  }
}

async function syncSoftwareSupportTicketInner(itemId: string): Promise<SupportSyncResult> {
  const config = readSupportIntakeConfig();
  if (!config) {
    console.warn("[syncSoftwareSupportTicket] skipped: SUPPORT_INTAKE_SOURCE_ID / SECRET not set");
    return { status: "skipped", reason: "not_configured" };
  }

  const admin = await createAdminClient();
  const { data: item } = await admin
    .from("board_items")
    .select("id, name, board_id, assignee_id, created_by, metadata, due_date")
    .eq("id", itemId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!item?.assignee_id) return { status: "skipped", reason: "no_assignee" };

  const { data: board } = await admin
    .from("boards")
    .select("id, workspace_id, external_source")
    .eq("id", item.board_id)
    .maybeSingle();
  if (!board) return { status: "failed", reason: "Board not found" };

  const existingTicket = supportTicketFromMetadata(item.metadata);
  if (existingTicket) return { status: "exists", ticket: existingTicket };

  const guestCreated = item.created_by
    ? await isAcceptedBoardGuest(admin, item.board_id, item.created_by)
    : false;
  if (guestCreated) return { status: "skipped", reason: "guest" };

  const [{ data: columns }, { data: cells }] = await Promise.all([
    admin
      .from("board_columns")
      .select("id, key, name, type, config")
      .eq("board_id", item.board_id),
    admin.from("item_cells").select("column_id, value").eq("item_id", itemId),
  ]);

  const typedColumns = (columns || []) as SupportColumn[];
  if (
    !shouldOpenSupportTicket({
      externalSource: board.external_source,
      columnKeys: typedColumns.map((column) => column.key),
      assigneeId: item.assignee_id,
      existingTicket,
      guestCreated,
    })
  ) {
    return { status: "skipped", reason: "not_support_board" };
  }

  if (board.external_source !== ARYX_SUPPORT_SOURCE) {
    await admin
      .from("boards")
      .update({ external_source: ARYX_SUPPORT_SOURCE })
      .eq("id", board.id);
  }
  const cellsByColumn = new Map((cells || []).map((cell) => [cell.column_id, cell.value]));
  const cellFor = (...needles: string[]) => {
    const column = findSupportColumn(typedColumns, ...needles);
    return column ? { column, value: cellsByColumn.get(column.id) } : null;
  };

  const requestType = cellFor(SOFTWARE_DEV_COLUMN.requestType, "request type");
  const targetSystem = cellFor(SOFTWARE_DEV_COLUMN.targetSystem, "target system");
  const department = cellFor(SOFTWARE_DEV_COLUMN.department, "department");
  const priority = cellFor(SOFTWARE_DEV_COLUMN.priority, "priority");
  const justification = cellFor(SOFTWARE_DEV_COLUMN.justification, "justification");
  const due = cellFor(SOFTWARE_DEV_COLUMN.due, "due", "due_date");

  const requester = item.created_by ? await profileContact(admin, item.created_by) : null;
  const assignee = item.assignee_id ? await profileContact(admin, item.assignee_id) : null;
  const requesterEmail = requester?.email || assignee?.email;
  if (!requesterEmail) {
    console.warn("[syncSoftwareSupportTicket] skipped: no requester email", itemId);
    return { status: "skipped", reason: "no_email" };
  }

  const itemUrl = `${appBaseUrl()}${boardPath(board.workspace_id, board.id)}`;
  const neededBy = textCell(due?.value) || item.due_date || "";
  const payload = buildSoftwareSupportPayload({
    itemId: item.id,
    itemName: item.name,
    itemUrl,
    requesterEmail,
    requesterName: requester?.name,
    assigneeEmail: assignee?.email,
    priority: optionLabel(priority?.value, priority?.column.config) || undefined,
    requestType: optionLabel(requestType?.value, requestType?.column.config) || undefined,
    targetSystem: optionLabel(targetSystem?.value, targetSystem?.column.config) || undefined,
    department: optionLabel(department?.value, department?.column.config) || undefined,
    justification: textCell(justification?.value) || undefined,
    neededBy: neededBy || undefined,
  });

  const ticket = await postSupportIntake(config, payload);
  if (!ticket) return { status: "failed", reason: "ARYX Support did not accept the ticket" };

  const metadata = mergeSupportTicketMetadata(item.metadata, ticket) as Json;
  await admin.from("board_items").update({ metadata }).eq("id", itemId);

  const linkColumn = findSupportColumn(
    typedColumns,
    SOFTWARE_DEV_COLUMN.supportTicket,
    "support ticket"
  );
  if (linkColumn && (item.assignee_id || item.created_by)) {
    const label =
      ticket.ticket_number != null ? `#${ticket.ticket_number}` : "Support ticket";
    await admin.from("item_cells").upsert(
      {
        item_id: itemId,
        column_id: linkColumn.id,
        value: { url: ticket.url, text: label } as Json,
        updated_by: (item.assignee_id ?? item.created_by) as string,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "item_id,column_id" }
    );
  }

  return { status: "opened", ticket };
}

async function postSupportIntake(
  config: SupportIntakeConfig,
  payload: SoftwareSupportPayload
): Promise<SupportTicketRef | null> {
  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-inbound-source-id": config.sourceId,
      "x-webhook-secret": config.secret,
    },
    body: JSON.stringify(payload),
  });

  const body = (await response.json().catch(() => null)) as
    | { ticket_id?: string; ticket_number?: string | number | null; url?: string; error?: string }
    | null;

  if (!response.ok || !body?.ticket_id || !body.url) {
    console.error("[syncSoftwareSupportTicket] intake failed", response.status, body?.error);
    return null;
  }

  return {
    ticket_id: body.ticket_id,
    ticket_number: body.ticket_number ?? null,
    url: body.url,
  };
}

async function profileContact(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  userId: string
): Promise<{ email: string; name?: string } | null> {
  const [{ data: auth }, { data: profile }] = await Promise.all([
    admin.auth.admin.getUserById(userId),
    admin.from("profiles").select("full_name").eq("id", userId).maybeSingle(),
  ]);
  const email = auth.user?.email?.trim();
  if (!email) return null;
  return { email, name: profile?.full_name?.trim() || undefined };
}

async function isAcceptedBoardGuest(
  admin: Awaited<ReturnType<typeof createAdminClient>>,
  boardId: string,
  userId: string
): Promise<boolean> {
  const { data } = await admin
    .from("board_guests")
    .select("id")
    .eq("board_id", boardId)
    .eq("user_id", userId)
    .not("accepted_at", "is", null)
    .maybeSingle();
  return Boolean(data);
}

function findSupportColumn(columns: SupportColumn[], ...needles: string[]) {
  const normalized = needles.map((needle) => needle.toLowerCase());
  return columns.find((column) => {
    const key = column.key.toLowerCase();
    const name = column.name.toLowerCase();
    return normalized.includes(key) || normalized.includes(name);
  });
}

function appBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
}
