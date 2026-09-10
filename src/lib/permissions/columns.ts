import type { ColumnRestriction } from "@/types/database.types";
import type { WorkspaceRole } from "@/lib/utils/permissions";

export function restrictionRole(
  workspaceRole: WorkspaceRole
): "admin" | "member" | "viewer" {
  if (workspaceRole === "owner" || workspaceRole === "admin") return "admin";
  return workspaceRole;
}

export function columnAccess(
  workspaceRole: WorkspaceRole,
  columnId: string,
  restrictions: Array<Pick<ColumnRestriction, "column_id" | "role" | "can_view" | "can_edit">>
): { canView: boolean; canEdit: boolean } {
  if (workspaceRole === "owner" || workspaceRole === "admin") {
    return { canView: true, canEdit: true };
  }

  const role = restrictionRole(workspaceRole);
  const match = restrictions.find(
    (restriction) => restriction.column_id === columnId && restriction.role === role
  );

  if (!match) {
    return {
      canView: true,
      canEdit: workspaceRole !== "viewer",
    };
  }

  return {
    canView: match.can_view,
    canEdit: match.can_view && match.can_edit,
  };
}
