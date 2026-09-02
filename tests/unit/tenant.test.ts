import { describe, it, expect } from "vitest";
import { roleAtLeast } from "@/lib/auth/tenant";

describe("roleAtLeast", () => {
  it("allows owner for every minimum role", () => {
    expect(roleAtLeast("owner", "viewer")).toBe(true);
    expect(roleAtLeast("owner", "member")).toBe(true);
    expect(roleAtLeast("owner", "admin")).toBe(true);
    expect(roleAtLeast("owner", "owner")).toBe(true);
  });

  it("denies viewer for member or higher", () => {
    expect(roleAtLeast("viewer", "viewer")).toBe(true);
    expect(roleAtLeast("viewer", "member")).toBe(false);
    expect(roleAtLeast("viewer", "admin")).toBe(false);
    expect(roleAtLeast("viewer", "owner")).toBe(false);
  });

  it("allows admin for admin and below, not owner", () => {
    expect(roleAtLeast("admin", "member")).toBe(true);
    expect(roleAtLeast("admin", "admin")).toBe(true);
    expect(roleAtLeast("admin", "owner")).toBe(false);
  });

  it("denies missing roles", () => {
    expect(roleAtLeast(undefined, "viewer")).toBe(false);
  });
});
