"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import type { BoardTemplate, Json } from "@/types/database.types";
import type { ActionResult } from "./workspaces";
import { buildTemplateUpdate, type TemplateJson } from "@/lib/utils/templates";
import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { getTemplate, updateTemplate } from "@/lib/db/templates";
import { workspacePath } from "@/lib/nav";
import { ARYX_SUPPORT_SOURCE } from "@/lib/support/constants";
import { ensureSoftwareDevelopmentTemplate } from "@/lib/support/ensure-template";
import { isSoftwareDevelopmentTemplate } from "@/lib/support/software-dev-template";

// Re-export types for convenience
export type { TemplateGroup, TemplateColumn, TemplateSampleItem, TemplateJson } from "@/lib/utils/templates";

/**
 * Get all templates for a workspace
 */
export async function getWorkspaceTemplatesAction(workspaceId: string): Promise<BoardTemplate[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    await ensureSoftwareDevelopmentTemplate(workspaceId, user.id);
  }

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
export async function getTemplateAction(templateId: string): Promise<BoardTemplate | null> {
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
export async function createTemplateFromBoardAction(
  boardId: string,
  workspaceId: string,
  name: string,
  description?: string,
  includeSampleItems: boolean = false
): Promise<ActionResult<BoardTemplate>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const supabase = access.supabase;
  const user = access.user;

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

  revalidatePath(workspacePath(workspaceId, "templates"), "page");
  revalidatePath("/", "layout");
  return { success: true, data };
}

/**
 * Update an existing template's name, description, and JSON blob.
 */
export async function updateTemplateAction(
  workspaceId: string,
  templateId: string,
  updates: {
    name: string;
    description?: string;
    json: TemplateJson;
  }
): Promise<ActionResult<BoardTemplate>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const existing = await getTemplate(templateId);
  if (!existing || existing.workspace_id !== workspaceId) {
    return { success: false, error: "Template not found" };
  }

  const payload = buildTemplateUpdate(updates);
  if (!payload.name) {
    return { success: false, error: "Template name is required" };
  }

  const result = await updateTemplate(templateId, payload);
  if (!result.success) {
    return { success: false, error: result.error };
  }

  const updated = await getTemplate(templateId);
  revalidatePath(workspacePath(workspaceId, "templates"), "page");
  revalidatePath(workspacePath(workspaceId, `templates/${templateId}/edit`), "page");
  return { success: true, data: updated ?? existing };
}

/**
 * Create a new template directly
 */
export async function createTemplateAction(
  workspaceId: string,
  name: string,
  description: string | undefined,
  templateJson: TemplateJson
): Promise<ActionResult<BoardTemplate>> {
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

  revalidatePath("/", "layout");
  return { success: true, data };
}

/**
 * Delete a template
 */
export async function deleteTemplateAction(templateId: string): Promise<ActionResult> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("board_templates")
    .delete()
    .eq("id", templateId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: true };
}

/**
 * Create a board from a template
 */
export async function createBoardFromTemplateAction(
  templateId: string,
  workspaceId: string,
  boardName: string
): Promise<ActionResult<{ boardId: string }>> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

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

  revalidatePath("/", "layout");
  return { success: true, data: { boardId: data } };
}

