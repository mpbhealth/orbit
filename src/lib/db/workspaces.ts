import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfiles } from "@/lib/db/profiles";
import type { WorkspaceWithRole } from "@/types/app.types";
import type { WorkspaceMembership } from "@/types/database.types";

/**
 * Get all workspaces for the current user
 */
export const getUserWorkspaces = cache(async (): Promise<WorkspaceWithRole[]> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("workspace_memberships")
    .select(`
      role,
      workspace:workspaces (
        id,
        name,
        created_by,
        created_at,
        training_mode,
        accounts_org_id
      )
    `)
    .eq("user_id", user.id)
    .eq("status", "active");

  if (error || !data) {
    return [];
  }

  const memberWorkspaces = data
    .filter((item) => item.workspace)
    .map((item) => ({
      ...(item.workspace as unknown as WorkspaceWithRole),
      role: item.role,
    }));

  const { data: guestRows } = await supabase
    .from("board_guests")
    .select("board_id")
    .eq("user_id", user.id)
    .not("accepted_at", "is", null);

  const guestBoardIds = [...new Set((guestRows ?? []).map((row) => row.board_id))];
  if (guestBoardIds.length > 0) {
    const { data: guestBoards } = await supabase
      .from("boards")
      .select("workspace_id")
      .in("id", guestBoardIds)
      .is("deleted_at", null);
    const seen = new Set(memberWorkspaces.map((workspace) => workspace.id));
    const workspaceIds = [
      ...new Set((guestBoards ?? []).map((board) => board.workspace_id).filter((id) => !seen.has(id))),
    ];
    if (workspaceIds.length > 0) {
      const { data: guestWorkspaces } = await supabase
        .from("workspaces")
        .select("id, name, created_by, created_at, training_mode, accounts_org_id")
        .in("id", workspaceIds);
      for (const workspace of guestWorkspaces ?? []) {
        memberWorkspaces.push({
          ...(workspace as WorkspaceWithRole),
          role: "viewer",
          isGuest: true,
        });
      }
    }
  }

  return memberWorkspaces;
});

/**
 * Get a single workspace by ID
 */
export async function getWorkspace(workspaceId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workspaces")
    .select("*")
    .eq("id", workspaceId)
    .single();

  if (error) {
    return null;
  }

  return data;
}

/**
 * Get the current user's role in a workspace
 */
export async function getWorkspaceRole(workspaceId: string) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from("workspace_memberships")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (error) {
    return null;
  }

  return data.role;
}

/**
 * Get workspace with user's role
 */
export async function getWorkspaceWithRole(
  workspaceId: string
): Promise<WorkspaceWithRole | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: membership, error: membershipError } = await supabase
    .from("workspace_memberships")
    .select(`
      role,
      workspace:workspaces (
        id,
        name,
        created_by,
        created_at,
        training_mode,
        accounts_org_id
      )
    `)
    .eq("workspace_id", workspaceId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .single();

  if (!membershipError && membership?.workspace) {
    return {
      ...(membership.workspace as unknown as WorkspaceWithRole),
      role: membership.role,
    };
  }

  const { data: guestRows } = await supabase
    .from("board_guests")
    .select("board_id")
    .eq("user_id", user.id)
    .not("accepted_at", "is", null);
  const guestBoardIds = (guestRows ?? []).map((row) => row.board_id);
  if (guestBoardIds.length === 0) {
    return null;
  }
  const { data: guestBoard } = await supabase
    .from("boards")
    .select("id")
    .eq("workspace_id", workspaceId)
    .in("id", guestBoardIds)
    .is("deleted_at", null)
    .limit(1)
    .maybeSingle();

  if (!guestBoard) {
    return null;
  }

  const workspace = await getWorkspace(workspaceId);
  if (!workspace) {
    return null;
  }

  return {
    ...workspace,
    role: "viewer",
    isGuest: true,
  };
}

export type WorkspaceMemberRow = WorkspaceMembership & {
  user: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
    created_at: string;
  } | null;
};

export type WorkspaceInvitationRow = {
  id: string;
  workspace_id: string;
  email: string;
  role: WorkspaceMembership["role"];
  status: "pending" | "accepted" | "revoked" | "expired";
  accounts_invite_id: string | null;
  invited_by: string | null;
  expires_at: string;
  created_at: string;
  acceptUrl?: string | null;
};

/**
 * Get all memberships for a workspace
 */
export async function getWorkspaceMemberships(
  workspaceId: string
): Promise<WorkspaceMemberRow[]> {
  const supabase = await createClient();

  const { data: memberships, error } = await supabase
    .from("workspace_memberships")
    .select("workspace_id, user_id, role, status, created_at")
    .eq("workspace_id", workspaceId)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching workspace memberships:", error);
    return [];
  }

  if (!memberships?.length) return [];

  const profiles = await getProfiles(memberships.map((row) => row.user_id));
  const byId = Object.fromEntries(profiles.map((profile) => [profile.id, profile]));

  return memberships.map((row) => {
    const profile = byId[row.user_id];
    return {
      ...row,
      user: profile
        ? {
            id: profile.id,
            full_name: profile.full_name,
            avatar_url: profile.avatar_url,
            created_at: profile.created_at,
          }
        : null,
    };
  });
}

export async function getWorkspaceInvitations(
  workspaceId: string
): Promise<WorkspaceInvitationRow[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workspace_invitations")
    .select(
      "id, workspace_id, email, role, status, accounts_invite_id, invited_by, expires_at, created_at"
    )
    .eq("workspace_id", workspaceId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Error fetching workspace invitations:", error);
    return [];
  }

  return (data || []) as WorkspaceInvitationRow[];
}

