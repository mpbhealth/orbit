import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { PublicForm, FormSubmission, Json } from "@/types/database.types";

export interface FormField {
  id: string;
  key: string;
  label: string;
  type: "text" | "number" | "date" | "checkbox" | "textarea" | "select" | "email" | "phone";
  column_key?: string;
  required: boolean;
  placeholder?: string;
  options?: { label: string; value: string }[];
}

/**
 * Get all forms for a board
 */
export async function getBoardForms(boardId: string): Promise<PublicForm[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_forms")
    .select("*")
    .eq("board_id", boardId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching forms:", error);
    return [];
  }

  return data;
}

/**
 * Get a form by ID
 */
export async function getForm(formId: string): Promise<PublicForm | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("public_forms")
    .select("*")
    .eq("id", formId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get a public form by slug (for public access)
 */
export async function getPublicFormBySlug(
  slug: string
): Promise<{
  id: string;
  name: string;
  description: string | null;
  fields: FormField[];
  requires_captcha: boolean;
  thank_you_message?: string | null;
} | null> {
  const adminClient = await createAdminClient();

  // Note: get_public_form_by_slug RPC may not be in generated types
  const { data, error } = await (adminClient as any).rpc("get_public_form_by_slug", {
    p_slug: slug,
  });

  if (error || !data || (Array.isArray(data) && data.length === 0)) {
    return null;
  }

  const form = Array.isArray(data) ? data[0] : data;
  return {
    ...form,
    fields: form.fields as FormField[],
    thank_you_message: form.thank_you_message ?? "Thank you for your submission!",
  };
}

/**
 * Create a form
 */
export async function createForm(
  boardId: string,
  data: {
    name: string;
    description?: string;
    slug: string;
    fields: FormField[];
    target_group_id?: string;
    default_assignee_id?: string;
  }
): Promise<{ success: boolean; data?: PublicForm; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Not authenticated" };
  }

  const { data: form, error } = await supabase
    .from("public_forms")
    .insert({
      board_id: boardId,
      name: data.name,
      description: data.description || null,
      slug: data.slug,
      fields: data.fields as unknown as Json,
      target_group_id: data.target_group_id || null,
      default_assignee_id: data.default_assignee_id || null,
      created_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, data: form };
}

/**
 * Update a form
 */
export async function updateForm(
  formId: string,
  data: {
    name?: string;
    description?: string | null;
    slug?: string;
    fields?: FormField[];
    target_group_id?: string | null;
    default_assignee_id?: string | null;
    is_enabled?: boolean;
    requires_captcha?: boolean;
    thank_you_message?: string;
    notify_on_submission?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const updateData: Record<string, unknown> = { ...data };
  if (data.fields) {
    updateData.fields = data.fields as unknown as Json;
  }

  const { error } = await supabase
    .from("public_forms")
    .update(updateData)
    .eq("id", formId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Delete a form
 */
export async function deleteForm(formId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("public_forms")
    .delete()
    .eq("id", formId);

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

/**
 * Submit a public form
 */
export async function submitPublicForm(
  formId: string,
  data: Record<string, unknown>,
  ipAddress?: string,
  userAgent?: string,
  captcha?: { token?: string; answer?: unknown }
): Promise<{ success: boolean; itemId?: string; error?: string }> {
  const adminClient = await createAdminClient();

  const { data: form } = await adminClient
    .from("public_forms")
    .select("id, requires_captcha, fields, board_id")
    .eq("id", formId)
    .maybeSingle();

  if (form?.requires_captcha) {
    const { verifyFormCaptcha } = await import("@/lib/forms/captcha");
    if (!verifyFormCaptcha(captcha?.token, captcha?.answer)) {
      return { success: false, error: "Captcha failed. Try again." };
    }
  }

  // Note: submit_public_form RPC may not be in generated types
  const { data: itemId, error } = await (adminClient as any).rpc("submit_public_form", {
    p_form_id: formId,
    p_data: data as unknown as Json,
    p_ip_address: ipAddress || null,
    p_user_agent: userAgent || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const createdItemId = itemId as string | undefined;
  if (createdItemId && form) {
    const fields = (form.fields as unknown as FormField[]) || [];
    const { data: columns } = await adminClient
      .from("board_columns")
      .select("id, key, type, config")
      .eq("board_id", form.board_id);
    const { parseColumnType, validateCellValue } = await import("@/lib/columns");
    for (const field of fields) {
      if (!field.column_key || data[field.key] == null) continue;
      const column = (columns ?? []).find((entry) => entry.key === field.column_key);
      if (!column) continue;
      const parsed = parseColumnType(column.type);
      if (!parsed.ok) continue;
      const raw = data[field.key];
      const payload =
        column.type === "status" || column.type === "dropdown"
          ? { optionId: String(raw) }
          : column.type === "number"
            ? { value: Number(raw) }
            : column.type === "checkbox"
              ? { checked: Boolean(raw) }
              : column.type === "email" || column.type === "phone" || column.type === "text" || column.type === "long_text"
                ? { value: String(raw) }
                : { value: raw };
      const config =
        column.config && typeof column.config === "object" && !Array.isArray(column.config)
          ? (column.config as Record<string, unknown>)
          : {};
      const validated = validateCellValue(parsed.value, payload as Json, config);
      if (!validated.ok) continue;
      await adminClient.from("item_cells").upsert(
        {
          item_id: createdItemId,
          column_id: column.id,
          value: validated.value,
          updated_by: "form",
        },
        { onConflict: "item_id,column_id" }
      );
    }
  }
  if (createdItemId) {
    const { dispatchWorkspaceEvent } = await import("@/lib/events/dispatch");
    const { data: item } = await adminClient
      .from("board_items")
      .select("board_id, boards!inner(workspace_id)")
      .eq("id", createdItemId)
      .maybeSingle();
    const board = item?.boards as unknown as { workspace_id: string } | undefined;
    void dispatchWorkspaceEvent({
      type: "item_created",
      workspaceId: board?.workspace_id,
      boardId: item?.board_id,
      itemId: createdItemId,
    });
  }

  return { success: true, itemId: createdItemId };
}

/**
 * Get form submissions
 */
export async function getFormSubmissions(
  formId: string,
  limit: number = 50
): Promise<FormSubmission[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("form_submissions")
    .select("*")
    .eq("form_id", formId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Error fetching submissions:", error);
    return [];
  }

  return data;
}

// Note: generateSlug moved to @/lib/utils/slug.ts for client-side usage
export { generateSlug } from "@/lib/utils/slug";


