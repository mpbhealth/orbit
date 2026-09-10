import { createAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database.types";
import { SOFTWARE_DEV_TEMPLATE_NAME } from "./constants";
import {
  isSoftwareDevelopmentTemplate,
  softwareDevelopmentTemplateJson,
} from "./software-dev-template";

export async function ensureSoftwareDevelopmentTemplate(
  workspaceId: string,
  createdBy: string
): Promise<void> {
  const admin = await createAdminClient();
  const { data: existing, error } = await admin
    .from("board_templates")
    .select("id, name, template_json")
    .eq("workspace_id", workspaceId);

  if (error) {
    console.error("[ensureSoftwareDevelopmentTemplate]", error);
    return;
  }

  if (existing?.some((row) => isSoftwareDevelopmentTemplate(row.template_json, row.name))) {
    return;
  }

  const { error: insertError } = await admin.from("board_templates").insert({
    workspace_id: workspaceId,
    name: SOFTWARE_DEV_TEMPLATE_NAME,
    description:
      "Software requests. The first assignee opens a Software Development Request in ARYX Support.",
    template_json: softwareDevelopmentTemplateJson() as unknown as Json,
    created_by: createdBy,
  });

  if (insertError) {
    console.error("[ensureSoftwareDevelopmentTemplate]", insertError);
  }
}
