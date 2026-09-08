import { createAdminClient } from "@/lib/supabase/server";
import { decryptSecret, encryptSecret } from "@/lib/mail/crypto";
import { APP_SECRET_KINDS, type AppSecretKind, type SecretSource } from "./app-secret-kinds";

export { APP_SECRET_KINDS, type AppSecretKind, type SecretSource } from "./app-secret-kinds";

const ENV_FOR_KIND: Record<AppSecretKind, string> = {
  openai_api_key: "OPENAI_API_KEY",
  gemini_api_key: "GOOGLE_GEMINI_API_KEY",
  resend_api_key: "RESEND_API_KEY",
  digest_from_email: "DIGEST_FROM_EMAIL",
  graph_client_id: "MICROSOFT_GRAPH_CLIENT_ID",
  graph_client_secret: "MICROSOFT_GRAPH_CLIENT_SECRET",
  gmail_client_id: "GOOGLE_MAIL_CLIENT_ID",
  gmail_client_secret: "GOOGLE_MAIL_CLIENT_SECRET",
};

export function envNameForSecret(kind: AppSecretKind): string {
  return ENV_FOR_KIND[kind];
}

export function hostingValue(kind: AppSecretKind): string | null {
  const value = process.env[ENV_FOR_KIND[kind]]?.trim();
  return value ? value : null;
}

export function secretSource(workspaceHas: boolean, hostingHas: boolean): SecretSource {
  if (workspaceHas) return "workspace";
  if (hostingHas) return "hosting";
  return "none";
}

export async function workspaceHasSecret(
  workspaceId: string,
  kind: AppSecretKind
): Promise<boolean> {
  const admin = await createAdminClient();
  const { data } = await admin
    .from("workspace_app_secrets")
    .select("workspace_id")
    .eq("workspace_id", workspaceId)
    .eq("kind", kind)
    .maybeSingle();
  return Boolean(data);
}

export async function readWorkspaceSecret(
  workspaceId: string,
  kind: AppSecretKind
): Promise<string | null> {
  const admin = await createAdminClient();
  const { data } = await admin
    .from("workspace_app_secrets")
    .select("ciphertext")
    .eq("workspace_id", workspaceId)
    .eq("kind", kind)
    .maybeSingle();
  if (!data?.ciphertext) return null;
  try {
    const value = decryptSecret(data.ciphertext).trim();
    return value || null;
  } catch {
    return null;
  }
}

export async function resolveAppSecret(
  workspaceId: string | undefined,
  kind: AppSecretKind
): Promise<string | null> {
  if (workspaceId) {
    const stored = await readWorkspaceSecret(workspaceId, kind);
    if (stored) return stored;
  }
  return hostingValue(kind);
}

export async function upsertWorkspaceSecret(
  workspaceId: string,
  kind: AppSecretKind,
  plain: string,
  updatedBy: string
): Promise<void> {
  const value = plain.trim();
  if (!value) return;
  const admin = await createAdminClient();
  const { error } = await admin.from("workspace_app_secrets").upsert({
    workspace_id: workspaceId,
    kind,
    ciphertext: encryptSecret(value),
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function deleteWorkspaceSecret(
  workspaceId: string,
  kind: AppSecretKind
): Promise<void> {
  const admin = await createAdminClient();
  await admin
    .from("workspace_app_secrets")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("kind", kind);
}

export async function secretSources(
  workspaceId: string,
  kinds: AppSecretKind[]
): Promise<Record<AppSecretKind, SecretSource>> {
  const admin = await createAdminClient();
  const { data } = await admin
    .from("workspace_app_secrets")
    .select("kind")
    .eq("workspace_id", workspaceId)
    .in("kind", kinds);

  const stored = new Set((data || []).map((row) => row.kind as AppSecretKind));
  const result = {} as Record<AppSecretKind, SecretSource>;
  for (const kind of kinds) {
    result[kind] = secretSource(stored.has(kind), Boolean(hostingValue(kind)));
  }
  return result;
}

export async function getOAuthApp(
  workspaceId: string,
  provider: "graph" | "gmail"
): Promise<{ clientId: string; clientSecret: string } | null> {
  const idKind = provider === "graph" ? "graph_client_id" : "gmail_client_id";
  const secretKind = provider === "graph" ? "graph_client_secret" : "gmail_client_secret";
  const [clientId, clientSecret] = await Promise.all([
    resolveAppSecret(workspaceId, idKind),
    resolveAppSecret(workspaceId, secretKind),
  ]);
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export async function isOAuthReady(workspaceId: string, provider: "graph" | "gmail") {
  return Boolean(await getOAuthApp(workspaceId, provider));
}
