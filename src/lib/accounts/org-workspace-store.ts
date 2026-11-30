import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import type { OrgWorkspaceStore } from "./org-workspace";

/** Service-role reads and one insert. The caller has already redeemed the Accounts ticket. */
export function orgWorkspaceStore(admin: SupabaseClient<Database>): OrgWorkspaceStore {
  return {
    async listLinkedWorkspaceIds(accountsOrgId) {
      const { data, error } = await admin
        .from("workspaces")
        .select("id")
        .eq("accounts_org_id", accountsOrgId)
        .limit(2);
      if (error) {
        console.error("org workspace lookup", error.message);
        return [];
      }
      return (data || []).map((row) => row.id);
    },
    async listMembershipWorkspaceIds(userId) {
      const { data, error } = await admin
        .from("workspace_memberships")
        .select("workspace_id")
        .eq("user_id", userId);
      if (error) throw new Error("membership lookup failed");
      return (data || []).map((row) => row.workspace_id);
    },
    async addMember(workspaceId, userId) {
      // Plain insert: a row that appeared since the lookup is left as it is.
      const { error } = await admin
        .from("workspace_memberships")
        .insert({ workspace_id: workspaceId, user_id: userId, role: "member", status: "active" });
      if (error) {
        console.error("org workspace join", error.message);
        return false;
      }
      return true;
    },
  };
}
