import type { Json, BoardColumn } from "@/types/database.types";

export interface TemplateGroup {
  name: string;
  color: string;
  position: number;
}

export interface TemplateColumn {
  key: string;
  name: string;
  type: BoardColumn["type"];
  config: Record<string, unknown>;
  position: number;
}

export interface TemplateSampleItem {
  name: string;
  groupIndex: number;
  cells: Record<string, unknown>;
}

export interface TemplateJson {
  groups: TemplateGroup[];
  columns: TemplateColumn[];
  sampleItems?: TemplateSampleItem[];
  kind?: string;
  external_source?: string;
}

/**
 * Parse template JSON safely
 */
export function parseTemplateJson(json: Json): TemplateJson {
  const parsed = json as Record<string, unknown>;
  return {
    groups: (parsed.groups as TemplateGroup[]) || [],
    columns: (parsed.columns as TemplateColumn[]) || [],
    sampleItems: parsed.sampleItems as TemplateSampleItem[] | undefined,
    kind: typeof parsed.kind === "string" ? parsed.kind : undefined,
    external_source:
      typeof parsed.external_source === "string" ? parsed.external_source : undefined,
  };
}

/**
 * Normalize a template save payload: trim text and reindex positions.
 */
export function buildTemplateUpdate(input: {
  name: string;
  description?: string;
  json: TemplateJson;
}): {
  name: string;
  description: string | undefined;
  template_json: TemplateJson;
} {
  const groups = input.json.groups.map((group, index) => ({
    name: group.name.trim() || `Group ${index + 1}`,
    color: group.color || "#6b7280",
    position: index,
  }));
  const columns = input.json.columns.map((column, index) => ({
    key: column.key.trim() || `col_${index}`,
    name: column.name.trim() || `Column ${index + 1}`,
    type: column.type,
    config: column.config ?? {},
    position: index,
  }));
  const lastGroup = Math.max(groups.length - 1, 0);
  const sampleItems = (input.json.sampleItems ?? []).map((item) => ({
    name: item.name.trim() || "Untitled",
    groupIndex: Math.min(Math.max(0, item.groupIndex), lastGroup),
    cells: item.cells ?? {},
  }));

  return {
    name: input.name.trim(),
    description: input.description?.trim() || undefined,
    template_json: {
      groups,
      columns,
      sampleItems: sampleItems.length > 0 ? sampleItems : undefined,
      ...(input.json.kind ? { kind: input.json.kind } : {}),
      ...(input.json.external_source
        ? { external_source: input.json.external_source }
        : {}),
    },
  };
}

