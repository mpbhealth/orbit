import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { PublicForm, FormSubmission, Json } from "@/types/database.types";

export interface FormField {
  id: string;
  key: string;
  label: string;
  type: "text" | "number" | "date" | "checkbox" | "textarea" | "select";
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
} | null> {
  const adminClient = await createAdminClient();

  const { data, error } = await adminClient.rpc("get_public_form_by_slug", {
    p_slug: slug,
  });

  if (error || !data || data.length === 0) {
    return null;
  }

  const form = data[0];
  return {
    ...form,
    fields: form.fields as FormField[],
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
  userAgent?: string
): Promise<{ success: boolean; itemId?: string; error?: string }> {
  const adminClient = await createAdminClient();

  const { data: itemId, error } = await adminClient.rpc("submit_public_form", {
    p_form_id: formId,
    p_data: data as unknown as Json,
    p_ip_address: ipAddress || null,
    p_user_agent: userAgent || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true, itemId };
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

/**
 * Generate a unique slug
 */
export function generateSlug(name: string): string {
  const baseSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  return `${baseSlug}-${randomSuffix}`;
}

