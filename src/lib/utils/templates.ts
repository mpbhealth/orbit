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
  };
}

