"use server";

import { requireWorkspaceMember } from "@/lib/auth/tenant";

export interface DigestPreview {
  workspaceId: string;
  date: string;
  summary: string;
  overdueCount: number;
  dueTodayCount: number;
  assignedCount: number;
}

export async function previewDigestAction(
  workspaceId: string
): Promise<{ success: boolean; data?: DigestPreview; error?: string }> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) {
    return { success: false, error: access.error };
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const { data: tasks, error } = await access.supabase
    .from("board_items")
    .select("id, name, due_date, boards!inner(workspace_id)")
    .eq("assignee_id", access.user.id)
    .eq("boards.workspace_id", workspaceId)
    .is("deleted_at", null);

  if (error) {
    return { success: false, error: error.message };
  }

  const overdueCount =
    tasks?.filter((task) => task.due_date && new Date(task.due_date) < today).length ?? 0;
  const dueTodayCount =
    tasks?.filter((task) => {
      if (!task.due_date) return false;
      const due = new Date(task.due_date);
      return due >= today && due < tomorrow;
    }).length ?? 0;

  const summary =
    overdueCount > 0
      ? `You have ${overdueCount} overdue item(s) that need attention.`
      : dueTodayCount > 0
        ? `You have ${dueTodayCount} item(s) due today.`
        : "No overdue or due-today items on your plate.";

  return {
    success: true,
    data: {
      workspaceId,
      date: new Date().toISOString(),
      summary,
      overdueCount,
      dueTodayCount,
      assignedCount: tasks?.length ?? 0,
    },
  };
}
