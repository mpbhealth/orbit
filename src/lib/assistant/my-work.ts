import { isCompletedStatus, statusTextFromCell } from "@/lib/columns";
import { APP, workspacePath } from "@/lib/nav/routes";
import type { AssistantTurnContext } from "./context";
import type { WorkAskBucket } from "./intent";

export type WorkBucket = "overdue" | "today" | "upcoming" | "unscheduled" | "completed";

export type WorkItemFact = {
  id: string;
  name: string;
  boardId: string;
  boardName: string;
  dueDate: string | null;
  status: string;
  href: string;
  assignedToMe: boolean;
  bucket: WorkBucket;
};

export type MyWorkSnapshot = {
  today: string;
  myWorkHref: string;
  counts: {
    mineAssigned: number;
    mineOverdue: number;
    mineToday: number;
    mineUpcoming: number;
    mineUnscheduled: number;
    workspaceOverdue: number;
    workspaceToday: number;
  };
  items: {
    mineOverdue: WorkItemFact[];
    mineToday: WorkItemFact[];
    mineUpcoming: WorkItemFact[];
    workspaceOverdue: WorkItemFact[];
  };
};

const LIST_CAP = 8;
const QUERY_CAP = 200;

type BoardJoin = { id: string; name: string; workspace_id?: string };

function firstRecord<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function dateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? null;
}

export function bucketForDue(
  due: string | null,
  today: string,
  completed: boolean
): WorkBucket {
  if (completed) return "completed";
  if (!due) return "unscheduled";
  if (due < today) return "overdue";
  if (due === today) return "today";
  return "upcoming";
}

function compareFacts(a: WorkItemFact, b: WorkItemFact) {
  if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  if (a.dueDate && !b.dueDate) return -1;
  if (!a.dueDate && b.dueDate) return 1;
  return a.name.localeCompare(b.name);
}

export function buildMyWorkSnapshot(input: {
  today: string;
  workspaceId: string;
  userId: string;
  rows: Array<{
    id: string;
    name: string;
    dueDate: string | null;
    assigneeId: string | null;
    boardId: string;
    boardName: string;
    completed: boolean;
    status: string;
  }>;
}): MyWorkSnapshot {
  const facts: WorkItemFact[] = input.rows.map((row) => {
    const due = dateKey(row.dueDate);
    const assignedToMe = row.assigneeId === input.userId;
    return {
      id: row.id,
      name: row.name,
      boardId: row.boardId,
      boardName: row.boardName,
      dueDate: due,
      status: row.status,
      href: workspacePath(input.workspaceId, `boards/${row.boardId}`),
      assignedToMe,
      bucket: bucketForDue(due, input.today, row.completed),
    };
  });

  const mine = facts.filter((item) => item.assignedToMe);
  const mineOpen = mine.filter((item) => item.bucket !== "completed");
  const mineOverdue = mineOpen.filter((item) => item.bucket === "overdue").sort(compareFacts);
  const mineToday = mineOpen.filter((item) => item.bucket === "today").sort(compareFacts);
  const mineUpcoming = mineOpen.filter((item) => item.bucket === "upcoming").sort(compareFacts);
  const workspaceOverdue = facts
    .filter((item) => item.bucket === "overdue")
    .sort(compareFacts);
  const workspaceToday = facts.filter((item) => item.bucket === "today").length;

  return {
    today: input.today,
    myWorkHref: APP.myWork,
    counts: {
      mineAssigned: mineOpen.length,
      mineOverdue: mineOverdue.length,
      mineToday: mineToday.length,
      mineUpcoming: mineUpcoming.length,
      mineUnscheduled: mineOpen.filter((item) => item.bucket === "unscheduled").length,
      workspaceOverdue: workspaceOverdue.length,
      workspaceToday,
    },
    items: {
      mineOverdue: mineOverdue.slice(0, LIST_CAP),
      mineToday: mineToday.slice(0, LIST_CAP),
      mineUpcoming: mineUpcoming.slice(0, LIST_CAP),
      workspaceOverdue: workspaceOverdue.slice(0, LIST_CAP),
    },
  };
}

function countWord(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function listLines(items: WorkItemFact[]) {
  return items.map((item) => {
    const due = item.dueDate ? ` — due ${item.dueDate}` : "";
    return `• ${item.name} — ${item.boardName}${due}`;
  });
}

export function formatOrbitWorkReply(
  snapshot: MyWorkSnapshot,
  bucket: WorkAskBucket
): string {
  const { counts, items, today } = snapshot;
  const lines: string[] = [];

  if (bucket === "overdue") {
    if (counts.mineOverdue === 0 && counts.workspaceOverdue === 0) {
      lines.push(`No overdue items in this workspace as of ${today}.`);
      if (counts.mineToday > 0) {
        lines.push(`${countWord(counts.mineToday, "item")} assigned to you due today.`);
      }
    } else if (counts.mineOverdue > 0) {
      lines.push(
        `Yes — ${countWord(counts.mineOverdue, "overdue item")} assigned to you (as of ${today}).`
      );
      lines.push(...listLines(items.mineOverdue));
      if (counts.workspaceOverdue > counts.mineOverdue) {
        lines.push(
          `${countWord(counts.workspaceOverdue, "overdue item")} in the workspace overall.`
        );
      }
    } else {
      lines.push(`None of the overdue items are assigned to you (as of ${today}).`);
      lines.push(
        `${countWord(counts.workspaceOverdue, "overdue item")} in the workspace:`
      );
      lines.push(...listLines(items.workspaceOverdue));
    }
  } else if (bucket === "today") {
    if (counts.mineToday === 0) {
      lines.push(`Nothing assigned to you is due today (${today}).`);
      if (counts.mineOverdue > 0) {
        lines.push(`${countWord(counts.mineOverdue, "overdue item")} still need attention.`);
      }
    } else {
      lines.push(
        `${countWord(counts.mineToday, "item")} assigned to you ${
          counts.mineToday === 1 ? "is" : "are"
        } due today (${today}).`
      );
      lines.push(...listLines(items.mineToday));
    }
  } else if (bucket === "upcoming") {
    if (counts.mineUpcoming === 0) {
      lines.push(`No upcoming dated items assigned to you after ${today}.`);
    } else {
      lines.push(`${countWord(counts.mineUpcoming, "upcoming item")} assigned to you.`);
      lines.push(...listLines(items.mineUpcoming));
    }
  } else if (counts.mineAssigned === 0) {
    lines.push(`Nothing is assigned to you in this workspace right now.`);
  } else {
    lines.push(
      `${countWord(counts.mineAssigned, "open item")} assigned to you: ${counts.mineOverdue} overdue, ${counts.mineToday} due today, ${counts.mineUpcoming} upcoming.`
    );
    if (items.mineOverdue.length) {
      lines.push("Overdue:");
      lines.push(...listLines(items.mineOverdue));
    }
    if (items.mineToday.length) {
      lines.push("Due today:");
      lines.push(...listLines(items.mineToday));
    }
  }

  return lines.join("\n");
}

type RawItem = {
  id: string;
  name: string;
  due_date: string | null;
  assignee_id: string | null;
  boards?: BoardJoin | BoardJoin[] | null;
};

function factsFromRows(rows: RawItem[] | null): Array<{
  id: string;
  name: string;
  dueDate: string | null;
  assigneeId: string | null;
  boardId: string;
  boardName: string;
}> {
  const out: Array<{
    id: string;
    name: string;
    dueDate: string | null;
    assigneeId: string | null;
    boardId: string;
    boardName: string;
  }> = [];
  for (const row of rows || []) {
    const board = firstRecord(row.boards);
    if (!board?.id) continue;
    out.push({
      id: row.id,
      name: row.name,
      dueDate: row.due_date,
      assigneeId: row.assignee_id,
      boardId: board.id,
      boardName: board.name,
    });
  }
  return out;
}

export async function loadMyWorkSnapshot(
  ctx: AssistantTurnContext,
  today: string
): Promise<MyWorkSnapshot> {
  const select = `
    id,
    name,
    due_date,
    assignee_id,
    boards!inner (
      id,
      name,
      workspace_id
    )
  `;

  const assigned = await ctx.supabase
    .from("board_items")
    .select(select)
    .eq("assignee_id", ctx.userId)
    .eq("boards.workspace_id", ctx.workspaceId)
    .is("deleted_at", null)
    .is("parent_id", null)
    .limit(QUERY_CAP);

  const dated = await ctx.supabase
    .from("board_items")
    .select(select)
    .eq("boards.workspace_id", ctx.workspaceId)
    .is("deleted_at", null)
    .is("parent_id", null)
    .not("due_date", "is", null)
    .lte("due_date", `${today}T23:59:59.999Z`)
    .limit(QUERY_CAP);

  const merged = new Map<string, ReturnType<typeof factsFromRows>[number]>();
  for (const row of [
    ...factsFromRows(assigned.data as RawItem[] | null),
    ...factsFromRows(dated.data as RawItem[] | null),
  ]) {
    merged.set(row.id, row);
  }

  const ids = [...merged.keys()];
  const statusByItem = new Map<string, { value: unknown; config?: unknown }>();
  if (ids.length) {
    const { data: cells } = await ctx.supabase
      .from("item_cells")
      .select(
        `
        item_id,
        value,
        column:board_columns!inner (
          type,
          config
        )
      `
      )
      .in("item_id", ids)
      .eq("board_columns.type", "status");

    for (const cell of cells || []) {
      const column = firstRecord(
        cell.column as { type?: string; config?: unknown } | { type?: string; config?: unknown }[]
      );
      if (!statusByItem.has(cell.item_id)) {
        statusByItem.set(cell.item_id, { value: cell.value, config: column?.config });
      }
    }
  }

  const rows = [...merged.values()].map((row) => {
    const status = statusByItem.get(row.id);
    return {
      ...row,
      completed: status ? isCompletedStatus(status.value, status.config) : false,
      status: status ? statusTextFromCell(status.value, status.config) || "open" : "open",
    };
  });

  return buildMyWorkSnapshot({
    today,
    workspaceId: ctx.workspaceId,
    userId: ctx.userId,
    rows,
  });
}
