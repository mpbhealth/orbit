import {
  buildMondayColumn,
  extractDependencyIds,
  mondayLabelTexts,
  parseDurationMinutes,
  parseMondayCellValue,
  slugify,
} from "./map";
import type {
  MondayBoard,
  MondayCell,
  MondayColumn,
  MondayDump,
  MondayFile,
  MondayGroup,
  MondayItem,
  MondayUpdate,
} from "./types";

const MONDAY_API = "https://api.monday.com/v2";

type MondayGraphqlResponse<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

async function mondayQuery<T>(token: string, query: string, variables?: Record<string, unknown>): Promise<T> {
  const response = await fetch(MONDAY_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: token,
      "API-Version": "2024-10",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`Monday API returned ${response.status}`);
  }

  const json = (await response.json()) as MondayGraphqlResponse<T>;
  if (json.errors?.length) {
    throw new Error(json.errors[0].message);
  }
  if (!json.data) {
    throw new Error("Monday API returned no data");
  }
  return json.data;
}

type MondayApiBoard = {
  id: string;
  name: string;
  groups: Array<{ id: string; title: string; color?: string }>;
  columns: Array<{ id: string; title: string; type: string; settings_str?: string }>;
};

type MondayApiItem = {
  id: string;
  name: string;
  group?: { id: string };
  parent_item?: { id: string } | null;
  column_values?: Array<{ id: string; type?: string; text?: string | null; value?: string | null }>;
  updates?: Array<{
    id: string;
    body?: string | null;
    text_body?: string | null;
    created_at?: string;
    creator?: { name?: string } | null;
  }>;
  assets?: Array<{ id: string; name: string; public_url?: string | null; url?: string | null }>;
  subitems?: MondayApiItem[];
};

const BOARD_QUERY = `
  query OrbitBoards($limit: Int!) {
    boards(limit: $limit) {
      id
      name
      groups { id title color }
      columns { id title type settings_str }
    }
  }
`;

const ITEMS_QUERY = `
  query OrbitItems($boardId: [ID!], $cursor: String) {
    boards(ids: $boardId) {
      items_page(limit: 100, cursor: $cursor) {
        cursor
        items {
          id
          name
          group { id }
          parent_item { id }
          column_values { id type text value }
          updates(limit: 50) {
            id
            body
            text_body
            created_at
            creator { name }
          }
          assets { id name public_url url }
          subitems {
            id
            name
            group { id }
            parent_item { id }
            column_values { id type text value }
            updates(limit: 20) {
              id
              body
              text_body
              created_at
              creator { name }
            }
            assets { id name public_url url }
          }
        }
      }
    }
  }
`;

function settingsOptions(settingsStr?: string): string[] {
  if (!settingsStr) return [];
  try {
    const parsed = JSON.parse(settingsStr) as { labels?: unknown };
    const labels = parsed.labels;
    const values = Array.isArray(labels)
      ? labels
      : labels && typeof labels === "object"
        ? Object.values(labels)
        : [];
    return mondayLabelTexts(values);
  } catch {
    return [];
  }
}

function filesFromItem(item: MondayApiItem, fileColumns: MondayColumn[]): MondayFile[] {
  const fromAssets = (item.assets || []).map((asset) => ({
    name: asset.name,
    url: asset.public_url || asset.url || undefined,
    assetId: asset.id,
  }));

  const fromCells: MondayFile[] = [];
  for (const column of fileColumns) {
    const cell = item.column_values?.find((value) => value.id === column.externalId);
    if (cell?.text == null || cell.text === "") continue;
    for (const part of String(cell.text)
      .split(/[,;]/)
      .map((value) => value.trim())
      .filter(Boolean)) {
      fromCells.push({
        name: part,
        url: /^https?:\/\//i.test(part) ? part : undefined,
      });
    }
  }

  const seen = new Set<string>();
  return [...fromAssets, ...fromCells].filter((file) => {
    const key = `${file.name}:${file.url || ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function updatesFromItem(item: MondayApiItem): MondayUpdate[] {
  return (item.updates || []).map((update) => ({
    externalId: update.id,
    body: stripHtml(update.text_body || update.body || ""),
    authorName: update.creator?.name || undefined,
    createdAt: update.created_at,
  }));
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function timeAndEstimate(item: MondayApiItem, columns: MondayColumn[]) {
  const timeEntries: MondayItem["timeEntries"] = [];
  let estimateMinutes: number | undefined;

  for (const column of columns) {
    const cell = item.column_values?.find((value) => value.id === column.externalId);
    if (!cell) continue;
    if (column.orbitType === "time_tracking") {
      const minutes = minutesFromMondayValue(cell.value, cell.text);
      if (!minutes) continue;
      if (/estimate/i.test(column.name)) {
        estimateMinutes = minutes;
      } else {
        timeEntries.push({ minutes, description: "Imported from Monday" });
      }
    }
  }

  return { timeEntries, estimateMinutes };
}

function minutesFromMondayValue(value: string | null | undefined, text: string | null | undefined): number | null {
  if (value) {
    try {
      const parsed = JSON.parse(value) as { duration?: number; started_at?: string };
      if (typeof parsed.duration === "number") {
        return Math.max(1, Math.round(parsed.duration / 60));
      }
    } catch {
      // fall through
    }
  }
  return text ? parseDurationMinutes(text) : null;
}

function dependenciesFromItem(item: MondayApiItem, columns: MondayColumn[]): string[] {
  const ids: string[] = [];
  for (const column of columns.filter((column) => column.orbitType === "dependency")) {
    const cell = item.column_values?.find((value) => value.id === column.externalId);
    if (cell?.value) {
      try {
        const parsed = JSON.parse(cell.value) as {
          linkedPulseIds?: Array<{ linkedPulseId?: number }>;
          item_ids?: number[];
        };
        for (const linked of parsed.linkedPulseIds || []) {
          if (linked.linkedPulseId) ids.push(String(linked.linkedPulseId));
        }
        for (const id of parsed.item_ids || []) ids.push(String(id));
      } catch {
        ids.push(...extractDependencyIds(cell.text || ""));
      }
    } else if (cell?.text) {
      ids.push(...extractDependencyIds(cell.text));
    }
  }
  return [...new Set(ids)];
}

function mapApiItem(
  item: MondayApiItem,
  columns: MondayColumn[],
  fallbackGroupId: string
): MondayItem {
  const cells: Record<string, MondayCell> = {};
  let assigneeRaw: string | undefined;
  let dueDate: string | undefined;
  let startDate: string | undefined;

  for (const column of columns) {
    if (column.orbitType === "dependency" || column.orbitType === "time_tracking") continue;
    const cell = item.column_values?.find((value) => value.id === column.externalId);
    const raw = cell?.text?.trim() || "";
    if (!raw && !cell?.value) continue;
    const value = parseMondayCellValue(column, raw || cell?.value || "");
    cells[column.externalId] = {
      columnExternalId: column.externalId,
      raw: raw || cell?.value || "",
      value,
    };
    if (column.orbitType === "person" && raw) assigneeRaw = raw;
    if (column.orbitType === "date") {
      const parsed = (value as { value?: string }).value;
      if (/start/i.test(column.name)) startDate = parsed;
      else dueDate = parsed;
    }
    if (column.orbitType === "timeline") {
      const range = value as { start?: string; end?: string };
      startDate = range.start || startDate;
      dueDate = range.end || dueDate;
    }
  }

  const { timeEntries, estimateMinutes } = timeAndEstimate(item, columns);

  return {
    externalId: item.id,
    name: item.name,
    groupExternalId: item.group?.id || fallbackGroupId,
    parentExternalId: item.parent_item?.id || undefined,
    cells,
    updates: updatesFromItem(item),
    files: filesFromItem(
      item,
      columns.filter((column) => column.orbitType === "file")
    ),
    dependencies: dependenciesFromItem(item, columns),
    timeEntries,
    estimateMinutes,
    assigneeRaw,
    dueDate,
    startDate,
  };
}

export async function pullMondayDump(token: string): Promise<MondayDump> {
  const trimmed = token.trim();
  if (!trimmed) {
    throw new Error("Monday API token is required");
  }

  const { boards } = await mondayQuery<{ boards: MondayApiBoard[] }>(trimmed, BOARD_QUERY, {
    limit: 50,
  });

  const result: MondayBoard[] = [];

  for (const board of boards || []) {
    const groups: MondayGroup[] = (board.groups || []).map((group) => ({
      externalId: group.id,
      name: group.title,
      color: group.color || null,
    }));
    if (groups.length === 0) {
      groups.push({ externalId: "default", name: "Default" });
    }

    const columns: MondayColumn[] = (board.columns || [])
      .filter((column) => !["name", "subtasks", "subitems"].includes(column.type))
      .map((column) =>
        buildMondayColumn({
          externalId: column.id,
          name: column.title,
          mondayType: column.type,
          samples: settingsOptions(column.settings_str),
        })
      );

    const items: MondayItem[] = [];
    let cursor: string | null = null;
    do {
      const page = await mondayQuery<{
        boards: Array<{ items_page?: { cursor?: string | null; items?: MondayApiItem[] } }>;
      }>(trimmed, ITEMS_QUERY, {
        boardId: [board.id],
        cursor,
      });
      const itemsPage = page.boards?.[0]?.items_page;
      for (const item of itemsPage?.items || []) {
        items.push(mapApiItem(item, columns, groups[0].externalId));
        for (const subitem of item.subitems || []) {
          items.push(
            mapApiItem(
              { ...subitem, parent_item: subitem.parent_item || { id: item.id } },
              columns,
              item.group?.id || groups[0].externalId
            )
          );
        }
      }
      cursor = itemsPage?.cursor || null;
    } while (cursor);

    result.push({
      externalId: board.id,
      name: board.name,
      groups,
      columns: columns.filter((column) => column.orbitType !== "dependency" && column.orbitType !== "time_tracking"),
      items,
    });
  }

  return { boards: result };
}

export function mondayAssetUrl(assetId: string): string {
  return `https://api.monday.com/v2/file/${assetId}`;
}

export { slugify };
