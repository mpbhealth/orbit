import { createAdminClient } from "@/lib/supabase/server";
import { decryptSecret, encryptSecret } from "./crypto";

export type MailProvider = "graph" | "gmail";

export type MailAccountRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  provider: MailProvider;
  email: string;
  status: "pending" | "connected" | "error" | "revoked";
  scopes: string[];
  sync_cursor: string | null;
  subscription_id: string | null;
  subscription_expires_at: string | null;
};

export function graphConfigured(): boolean {
  return Boolean(process.env.MICROSOFT_GRAPH_CLIENT_ID && process.env.MICROSOFT_GRAPH_CLIENT_SECRET);
}

export function gmailConfigured(): boolean {
  return Boolean(process.env.GOOGLE_MAIL_CLIENT_ID && process.env.GOOGLE_MAIL_CLIENT_SECRET);
}

export async function upsertMailAccount(input: {
  workspaceId: string;
  userId: string;
  provider: MailProvider;
  email: string;
  scopes: string[];
  refreshToken?: string;
  accessToken?: string;
  tokenExpiresAt?: Date;
}): Promise<string> {
  const admin = await createAdminClient();
  const { data, error } = await admin
    .from("mail_accounts")
    .upsert(
      {
        workspace_id: input.workspaceId,
        user_id: input.userId,
        provider: input.provider,
        email: input.email,
        status: "connected",
        scopes: input.scopes,
        last_error: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "workspace_id,user_id,provider,email" }
    )
    .select("id")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to save mail account");
  }

  await admin.from("mail_account_secrets").upsert({
    account_id: data.id,
    refresh_token_encrypted: input.refreshToken ? encryptSecret(input.refreshToken) : null,
    access_token_encrypted: input.accessToken ? encryptSecret(input.accessToken) : null,
    token_expires_at: input.tokenExpiresAt?.toISOString() ?? null,
  });

  return data.id;
}

export async function getAccountTokens(accountId: string): Promise<{
  account: MailAccountRow;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: string | null;
} | null> {
  const admin = await createAdminClient();
  const { data: account } = await admin
    .from("mail_accounts")
    .select(
      "id, workspace_id, user_id, provider, email, status, scopes, sync_cursor, subscription_id, subscription_expires_at"
    )
    .eq("id", accountId)
    .maybeSingle();
  if (!account) return null;

  const { data: secrets } = await admin
    .from("mail_account_secrets")
    .select("refresh_token_encrypted, access_token_encrypted, token_expires_at")
    .eq("account_id", accountId)
    .maybeSingle();

  return {
    account: account as MailAccountRow,
    accessToken: secrets?.access_token_encrypted
      ? decryptSecret(secrets.access_token_encrypted)
      : undefined,
    refreshToken: secrets?.refresh_token_encrypted
      ? decryptSecret(secrets.refresh_token_encrypted)
      : undefined,
    tokenExpiresAt: secrets?.token_expires_at,
  };
}

export async function saveAccountTokens(
  accountId: string,
  tokens: { accessToken?: string; refreshToken?: string; expiresAt?: Date }
) {
  const admin = await createAdminClient();
  await admin.from("mail_account_secrets").upsert({
    account_id: accountId,
    access_token_encrypted: tokens.accessToken ? encryptSecret(tokens.accessToken) : undefined,
    refresh_token_encrypted: tokens.refreshToken ? encryptSecret(tokens.refreshToken) : undefined,
    token_expires_at: tokens.expiresAt?.toISOString() ?? undefined,
  });
}
