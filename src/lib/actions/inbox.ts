"use server";

import { requireWorkspaceMember } from "@/lib/auth/tenant";
import { searchOrbit } from "@/lib/search/orbit";
import { APP_SECRET_KINDS, type AppSecretKind, type SecretSource } from "@/lib/workspace/app-secret-kinds";
import {
  deleteWorkspaceSecret,
  getOAuthApp,
  secretSources,
  upsertWorkspaceSecret,
} from "@/lib/workspace/app-secrets";
import type { ActionResult } from "./workspaces";

export type NotificationPrefs = {
  email_digest: boolean;
  email_assignment: boolean;
  email_mention: boolean;
  email_due_soon: boolean;
  email_invite: boolean;
};

export type InboxSetup = {
  assistantReady: boolean;
  transactionalReady: boolean;
  graphReady: boolean;
  gmailReady: boolean;
  mailboxCount: number;
  prefs: NotificationPrefs;
  sources: Record<AppSecretKind, SecretSource>;
};

const DEFAULT_PREFS: NotificationPrefs = {
  email_digest: true,
  email_assignment: false,
  email_mention: false,
  email_due_soon: false,
  email_invite: true,
};

export async function getInboxSetup(workspaceId: string): Promise<InboxSetup | null> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return null;

  const [sources, prefsRow, accounts, graphApp, gmailApp] = await Promise.all([
    secretSources(workspaceId, [...APP_SECRET_KINDS]),
    access.supabase
      .from("user_notification_prefs")
      .select("email_digest, email_assignment, email_mention, email_due_soon, email_invite")
      .eq("workspace_id", workspaceId)
      .eq("user_id", access.user.id)
      .maybeSingle(),
    access.supabase
      .from("mail_accounts")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("user_id", access.user.id)
      .eq("status", "connected"),
    getOAuthApp(workspaceId, "graph"),
    getOAuthApp(workspaceId, "gmail"),
  ]);

  return {
    assistantReady: sources.openai_api_key !== "none" || sources.gemini_api_key !== "none",
    transactionalReady: sources.resend_api_key !== "none",
    graphReady: Boolean(graphApp),
    gmailReady: Boolean(gmailApp),
    mailboxCount: accounts.data?.length ?? 0,
    prefs: prefsRow.data || DEFAULT_PREFS,
    sources,
  };
}

export async function saveNotificationPrefs(
  workspaceId: string,
  prefs: NotificationPrefs
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return { success: false, error: access.error };

  const { error } = await access.supabase.from("user_notification_prefs").upsert({
    user_id: access.user.id,
    workspace_id: workspaceId,
    email_digest: prefs.email_digest,
    email_assignment: prefs.email_assignment,
    email_mention: prefs.email_mention,
    email_due_soon: prefs.email_due_soon,
    email_invite: prefs.email_invite,
    updated_at: new Date().toISOString(),
  });

  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function saveWorkspaceAppSecrets(
  workspaceId: string,
  values: Partial<Record<AppSecretKind, string>>
): Promise<ActionResult> {
  const access = await requireWorkspaceMember(workspaceId, { minRole: "admin" });
  if (!access.ok) return { success: false, error: access.error };

  try {
    for (const kind of APP_SECRET_KINDS) {
      const raw = values[kind];
      if (typeof raw !== "string") continue;
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (trimmed === "__clear__") {
        await deleteWorkspaceSecret(workspaceId, kind);
        continue;
      }
      await upsertWorkspaceSecret(workspaceId, kind, trimmed, access.user.id);
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Save failed" };
  }

  return { success: true };
}

export async function searchWorkspaceItems(workspaceId: string, query: string) {
  return searchWorkspaceWork(workspaceId, query, "item");
}

export async function searchWorkspaceWork(
  workspaceId: string,
  query: string,
  kind: "item" | "board"
) {
  const access = await requireWorkspaceMember(workspaceId);
  if (!access.ok) return [];
  const hits = await searchOrbit({
    supabase: access.supabase,
    query,
    workspaceId,
  });
  return hits.filter((hit) => hit.type === kind).slice(0, 8);
}
