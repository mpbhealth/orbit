import { describe, it, expect } from "vitest";
import {
  canManageWorkspace,
  canCreateBoards,
  canInviteMembers,
  canDeleteWorkspace,
  canEditBoard,
  canEditItems,
  canDeleteItems,
  canAddComments,
  getRoleBadgeColor,
  getRoleDisplayName,
  accountsRoleFromOrbitRole,
  assignableWorkspaceRoles,
  canChangeMemberRole,
  canRemoveWorkspaceMember,
  type WorkspaceRole,
  type BoardRole,
} from "@/lib/utils/permissions";

describe("Permission Utilities", () => {
  describe("canManageWorkspace", () => {
    it("should return true for owner", () => {
      expect(canManageWorkspace("owner")).toBe(true);
    });

    it("should return true for admin", () => {
      expect(canManageWorkspace("admin")).toBe(true);
    });

    it("should return false for member", () => {
      expect(canManageWorkspace("member")).toBe(false);
    });

    it("should return false for viewer", () => {
      expect(canManageWorkspace("viewer")).toBe(false);
    });

    it("should return false for null", () => {
      expect(canManageWorkspace(null)).toBe(false);
    });
  });

  describe("canCreateBoards", () => {
    it("should return true for owner", () => {
      expect(canCreateBoards("owner")).toBe(true);
    });

    it("should return true for admin", () => {
      expect(canCreateBoards("admin")).toBe(true);
    });

    it("should return true for member", () => {
      expect(canCreateBoards("member")).toBe(true);
    });

    it("should return false for viewer", () => {
      expect(canCreateBoards("viewer")).toBe(false);
    });
  });

  describe("canInviteMembers", () => {
    it("should return true for owner", () => {
      expect(canInviteMembers("owner")).toBe(true);
    });

    it("should return true for admin", () => {
      expect(canInviteMembers("admin")).toBe(true);
    });

    it("should return false for member", () => {
      expect(canInviteMembers("member")).toBe(false);
    });

    it("should return false for viewer", () => {
      expect(canInviteMembers("viewer")).toBe(false);
    });
  });

  describe("canDeleteWorkspace", () => {
    it("should return true for owner", () => {
      expect(canDeleteWorkspace("owner")).toBe(true);
    });

    it("should return false for admin", () => {
      expect(canDeleteWorkspace("admin")).toBe(false);
    });

    it("should return false for member", () => {
      expect(canDeleteWorkspace("member")).toBe(false);
    });

    it("should return false for viewer", () => {
      expect(canDeleteWorkspace("viewer")).toBe(false);
    });
  });

  describe("canEditBoard", () => {
    it("should return true for workspace owner", () => {
      expect(canEditBoard("owner")).toBe(true);
    });

    it("should return true for workspace admin", () => {
      expect(canEditBoard("admin")).toBe(true);
    });

    it("should return false for workspace member without board role", () => {
      expect(canEditBoard("member")).toBe(false);
    });

    it("should return true for board admin", () => {
      expect(canEditBoard("member", "admin")).toBe(true);
    });
  });

  describe("canEditItems", () => {
    it("should return true for workspace owner", () => {
      expect(canEditItems("owner")).toBe(true);
    });

    it("should return true for workspace admin", () => {
      expect(canEditItems("admin")).toBe(true);
    });

    it("should return true for workspace member", () => {
      expect(canEditItems("member")).toBe(true);
    });

    it("should return false for workspace viewer", () => {
      expect(canEditItems("viewer")).toBe(false);
    });

    it("should return true for board member even if workspace viewer", () => {
      expect(canEditItems("viewer", "member")).toBe(true);
    });
  });

  describe("canAddComments", () => {
    it("should return true for non-viewers", () => {
      expect(canAddComments("owner")).toBe(true);
      expect(canAddComments("admin")).toBe(true);
      expect(canAddComments("member")).toBe(true);
    });

    it("should return false for viewers", () => {
      expect(canAddComments("viewer")).toBe(false);
    });
  });

  describe("getRoleBadgeColor", () => {
    it("should return correct colors for each role", () => {
      expect(getRoleBadgeColor("owner")).toContain("amber");
      expect(getRoleBadgeColor("admin")).toContain("purple");
      expect(getRoleBadgeColor("member")).toContain("blue");
      expect(getRoleBadgeColor("viewer")).toContain("gray");
    });
  });

  describe("workspace access changes", () => {
    it("lets an owner assign every role", () => {
      expect(assignableWorkspaceRoles("owner")).toEqual([
        "owner",
        "admin",
        "member",
        "viewer",
      ]);
    });

    it("does not let an admin grant owner", () => {
      expect(assignableWorkspaceRoles("admin")).not.toContain("owner");
      expect(
        canChangeMemberRole({
          actorRole: "admin",
          actorUserId: "a",
          targetUserId: "b",
          currentRole: "member",
          nextRole: "owner",
          ownerCount: 1,
        }).allowed
      ).toBe(false);
    });

    it("blocks demoting the last owner", () => {
      expect(
        canChangeMemberRole({
          actorRole: "owner",
          actorUserId: "a",
          targetUserId: "a",
          currentRole: "owner",
          nextRole: "admin",
          ownerCount: 1,
        }).allowed
      ).toBe(false);
    });

    it("blocks removing yourself or the last owner", () => {
      expect(
        canRemoveWorkspaceMember({
          actorRole: "admin",
          actorUserId: "a",
          targetUserId: "a",
          targetRole: "admin",
          ownerCount: 1,
        }).allowed
      ).toBe(false);
      expect(
        canRemoveWorkspaceMember({
          actorRole: "owner",
          actorUserId: "a",
          targetUserId: "b",
          targetRole: "owner",
          ownerCount: 1,
        }).allowed
      ).toBe(false);
    });

    it("maps Orbit viewer to Accounts member", () => {
      expect(accountsRoleFromOrbitRole("viewer")).toBe("member");
      expect(accountsRoleFromOrbitRole("admin")).toBe("admin");
    });
  });

  describe("getRoleDisplayName", () => {
    it("should return correct display names", () => {
      expect(getRoleDisplayName("owner")).toBe("Owner");
      expect(getRoleDisplayName("admin")).toBe("Admin");
      expect(getRoleDisplayName("member")).toBe("Member");
      expect(getRoleDisplayName("viewer")).toBe("Viewer");
      expect(getRoleDisplayName(null)).toBe("Unknown");
    });
  });
});

