import { describe, expect, it } from "vitest";
import { columnAccess, restrictionRole } from "@/lib/permissions/columns";

const restrictions = [
  { column_id: "col-secret", role: "member" as const, can_view: true, can_edit: false },
  { column_id: "col-secret", role: "viewer" as const, can_view: false, can_edit: false },
];

describe("restrictionRole", () => {
  it("maps owner and admin to admin", () => {
    expect(restrictionRole("owner")).toBe("admin");
    expect(restrictionRole("admin")).toBe("admin");
  });

  it("keeps member and viewer", () => {
    expect(restrictionRole("member")).toBe("member");
    expect(restrictionRole("viewer")).toBe("viewer");
  });
});

describe("columnAccess", () => {
  it("lets owners and admins view and edit every column", () => {
    expect(columnAccess("owner", "col-secret", restrictions)).toEqual({
      canView: true,
      canEdit: true,
    });
    expect(columnAccess("admin", "col-secret", restrictions)).toEqual({
      canView: true,
      canEdit: true,
    });
  });

  it("honors a member restriction that is view-only", () => {
    expect(columnAccess("member", "col-secret", restrictions)).toEqual({
      canView: true,
      canEdit: false,
    });
  });

  it("hides a column from viewers when restricted", () => {
    expect(columnAccess("viewer", "col-secret", restrictions)).toEqual({
      canView: false,
      canEdit: false,
    });
  });

  it("defaults members to editable and viewers to view-only when unrestricted", () => {
    expect(columnAccess("member", "col-open", restrictions)).toEqual({
      canView: true,
      canEdit: true,
    });
    expect(columnAccess("viewer", "col-open", restrictions)).toEqual({
      canView: true,
      canEdit: false,
    });
  });
});
