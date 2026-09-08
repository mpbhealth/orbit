-- Workspace-owned assistant/mail keys. Service role only — never grant authenticated.
-- Values are ciphertext from the app (MAIL_TOKEN_KEY). Admins save from Settings.

CREATE TABLE IF NOT EXISTS public.workspace_app_secrets (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN (
    'openai_api_key',
    'gemini_api_key',
    'resend_api_key',
    'digest_from_email',
    'graph_client_id',
    'graph_client_secret',
    'gmail_client_id',
    'gmail_client_secret'
  )),
  ciphertext text NOT NULL,
  updated_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, kind)
);

CREATE INDEX IF NOT EXISTS idx_workspace_app_secrets_workspace
  ON public.workspace_app_secrets (workspace_id);

ALTER TABLE public.workspace_app_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_app_secrets FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.workspace_app_secrets FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.workspace_app_secrets TO service_role;

COMMENT ON TABLE public.workspace_app_secrets IS
  'Encrypted workspace overrides for assistant and mailbox apps. Hosting env is the fallback.';
