export const APP_SECRET_KINDS = [
  "openai_api_key",
  "gemini_api_key",
  "resend_api_key",
  "digest_from_email",
  "graph_client_id",
  "graph_client_secret",
  "gmail_client_id",
  "gmail_client_secret",
] as const;

export type AppSecretKind = (typeof APP_SECRET_KINDS)[number];
export type SecretSource = "workspace" | "hosting" | "none";
