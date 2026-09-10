import { createClient, createAdminClient } from "@/lib/supabase/server";
import { ARYX_SUPPORT_SOURCE } from "@/lib/support/constants";
import { isSoftwareDevelopmentTemplate } from "@/lib/support/software-dev-template";
import type { BoardTemplate, BoardColumn, BoardGroup, Json } from "@/types/database.types";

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
 * Get all templates for a workspace
 */
export async function getWorkspaceTemplates(workspaceId: string): Promise<BoardTemplate[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_templates")
    .select("*")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching templates:", error);
    return [];
  }

  return data;
}

/**
 * Get a single template by ID
 */
export async function getTemplate(templateId: string): Promise<BoardTemplate | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("board_templates")
    .select("*")
    .eq("id", templateId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Create a template from an existing board
 */
export async function createTemplateFromBoard(
  boardId: string,
  workspaceId: string,
  name: string,
  description?: string,
  includeSampleItems: boolean = false
): Promise<{ success: boolean; data?: BoardTemplate; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  // Fetch board groups and columns
  const [{ data: groups }, { data: columns }, { data: items }] = await Promise.all([
    supabase
      .from("board_groups")
      .select("*")
      .eq("board_id", boardId)
      .is("deleted_at", null)
      .order("position"),
    supabase
      .from("board_columns")
      .select("*")
      .eq("board_id", boardId)
      .order("position"),
    includeSampleItems
      ? supabase
          .from("board_items")
          .select("*, item_cells(*)")
          .eq("board_id", boardId)
          .is("deleted_at", null)
          .limit(10)
      : Promise.resolve({ data: [] }),
  ]);

  if (!groups || !columns) {
    return { success: false, error: "Failed to fetch board structure" };
  }

  // Build template JSON
  const templateJson: TemplateJson = {
    groups: groups.map((g, index) => ({
      name: g.name,
      color: g.color || "#6b7280",
      position: index,
    })),
    columns: columns.map((c, index) => ({
      key: c.key,
      name: c.name,
      type: c.type,
      config: (c.config as Record<string, unknown>) || {},
      position: index,
    })),
  };

  // Add sample items if requested
  if (includeSampleItems && items && items.length > 0) {
    const groupIndexMap = new Map(groups.map((g, i) => [g.id, i]));
    const columnKeyMap = new Map(columns.map((c) => [c.id, c.key]));

    templateJson.sampleItems = items.map((item) => {
      const cells: Record<string, unknown> = {};
      
      // Type assertion for the joined cells
      const itemCells = (item as unknown as { item_cells: Array<{ column_id: string; value: unknown }> }).item_cells;
      
      if (itemCells) {
        itemCells.forEach((cell) => {
          const columnKey = columnKeyMap.get(cell.column_id);
          if (columnKey) {
            cells[columnKey] = cell.value;
          }
        });
      }

      return {
        name: item.name,
        groupIndex: groupIndexMap.get(item.group_id) || 0,
        cells,
      };
    });
  }

  // Create template
  const { data, error } = await supabase
    .from("board_templates")
    .insert({
      workspace_id: workspaceId,
      name,
      description,
      template_json: templateJson as unknown as Json,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data };
}

/**
 * Create a new template directly
 */
export async function createTemplate(
  workspaceId: string,
  name: string,
  description: string | undefined,
  templateJson: TemplateJson
): Promise<{ success: boolean; data?: BoardTemplate; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data, error } = await supabase
    .from("board_templates")
    .insert({
      workspace_id: workspaceId,
      name,
      description,
      template_json: templateJson as unknown as Json,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data };
}

/**
 * Update a template
 */
export async function updateTemplate(
  templateId: string,
  updates: {
    name?: string;
    description?: string;
    template_json?: TemplateJson;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const updateData: Record<string, unknown> = {};
  if (updates.name !== undefined) updateData.name = updates.name;
  if (updates.description !== undefined) updateData.description = updates.description;
  if (updates.template_json !== undefined) updateData.template_json = updates.template_json;

  const { error } = await supabase
    .from("board_templates")
    .update(updateData)
    .eq("id", templateId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a template
 */
export async function deleteTemplate(templateId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_templates")
    .delete()
    .eq("id", templateId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Create a board from a template
 */
export async function createBoardFromTemplate(
  templateId: string,
  workspaceId: string,
  boardName: string
): Promise<{ success: boolean; boardId?: string; error?: string }> {
  const adminClient = await createAdminClient();

  const { data, error } = await adminClient.rpc("create_board_from_template", {
    p_template_id: templateId,
    p_board_name: boardName,
    p_workspace_id: workspaceId,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: template } = await adminClient
    .from("board_templates")
    .select("name, template_json")
    .eq("id", templateId)
    .maybeSingle();
  if (data && isSoftwareDevelopmentTemplate(template?.template_json, template?.name)) {
    await adminClient
      .from("boards")
      .update({ external_source: ARYX_SUPPORT_SOURCE })
      .eq("id", data);
  }

  return { success: true, boardId: data };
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

