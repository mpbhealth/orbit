-- MailSuite (connected mailbox) + transactional notification prefs.
-- Tokens live in mail_account_secrets — no authenticated SELECT.

CREATE TABLE IF NOT EXISTS public.user_notification_prefs (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email_digest boolean NOT NULL DEFAULT true,
  email_assignment boolean NOT NULL DEFAULT false,
  email_mention boolean NOT NULL DEFAULT false,
  email_due_soon boolean NOT NULL DEFAULT false,
  email_invite boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, workspace_id)
);

ALTER TABLE public.user_notification_prefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notification_prefs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own notification prefs" ON public.user_notification_prefs;
CREATE POLICY "Users manage own notification prefs"
  ON public.user_notification_prefs FOR ALL
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_notification_prefs TO authenticated;

CREATE TABLE IF NOT EXISTS public.transactional_email_ledger (
  idempotency_key text PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  template text NOT NULL,
  entity_id text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  provider_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tx_email_ledger_workspace
  ON public.transactional_email_ledger (workspace_id, created_at DESC);

ALTER TABLE public.transactional_email_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactional_email_ledger FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.transactional_email_ledger FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.transactional_email_ledger TO service_role;

CREATE TABLE IF NOT EXISTS public.mail_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('graph', 'gmail')),
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'connected', 'error', 'revoked')),
  scopes text[] NOT NULL DEFAULT '{}',
  sync_cursor text,
  subscription_id text,
  subscription_expires_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, user_id, provider, email)
);

CREATE INDEX IF NOT EXISTS idx_mail_accounts_user
  ON public.mail_accounts (workspace_id, user_id);

CREATE INDEX IF NOT EXISTS idx_mail_accounts_subscription
  ON public.mail_accounts (subscription_expires_at)
  WHERE subscription_id IS NOT NULL AND status = 'connected';

CREATE TABLE IF NOT EXISTS public.mail_account_secrets (
  account_id uuid PRIMARY KEY REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
  refresh_token_encrypted text,
  access_token_encrypted text,
  token_expires_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.mail_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider_message_id text NOT NULL,
  thread_id text,
  subject text,
  snippet text,
  from_email text,
  from_name text,
  to_emails jsonb NOT NULL DEFAULT '[]'::jsonb,
  folder text NOT NULL DEFAULT 'inbox',
  is_read boolean NOT NULL DEFAULT false,
  is_draft boolean NOT NULL DEFAULT false,
  has_attachments boolean NOT NULL DEFAULT false,
  body_text text,
  body_html text,
  sent_at timestamptz,
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (account_id, provider_message_id)
);

CREATE INDEX IF NOT EXISTS idx_mail_messages_account
  ON public.mail_messages (account_id, received_at DESC NULLS LAST);

CREATE TABLE IF NOT EXISTS public.mail_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  mail_message_id uuid NOT NULL REFERENCES public.mail_messages(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.board_items(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (mail_message_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_mail_links_item
  ON public.mail_links (item_id);

CREATE TABLE IF NOT EXISTS public.mail_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  account_id uuid REFERENCES public.mail_accounts(id) ON DELETE CASCADE,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'done', 'failed')),
  run_after timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mail_jobs_due
  ON public.mail_jobs (status, run_after)
  WHERE status IN ('pending', 'failed');

CREATE TABLE IF NOT EXISTS public.mail_idempotency (
  id text PRIMARY KEY,
  workspace_id uuid REFERENCES public.workspaces(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.mail_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_accounts FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mail_account_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_account_secrets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mail_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mail_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_links FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mail_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.mail_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mail_idempotency FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own mail accounts" ON public.mail_accounts;
CREATE POLICY "Users manage own mail accounts"
  ON public.mail_accounts FOR ALL
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  );

REVOKE ALL ON public.mail_account_secrets FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mail_account_secrets TO service_role;

DROP POLICY IF EXISTS "Users read own mailbox" ON public.mail_messages;
CREATE POLICY "Users read own mailbox"
  ON public.mail_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mail_accounts a
      WHERE a.id = mail_messages.account_id
        AND a.user_id = (SELECT auth.uid())
        AND public.is_workspace_member(a.workspace_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users write own mailbox" ON public.mail_messages;
CREATE POLICY "Users write own mailbox"
  ON public.mail_messages FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.mail_accounts a
      WHERE a.id = mail_messages.account_id
        AND a.user_id = (SELECT auth.uid())
        AND public.is_workspace_member(a.workspace_id, (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.mail_accounts a
      WHERE a.id = mail_messages.account_id
        AND a.user_id = (SELECT auth.uid())
        AND public.is_workspace_member(a.workspace_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Members read mail links" ON public.mail_links;
CREATE POLICY "Members read mail links"
  ON public.mail_links FOR SELECT
  TO authenticated
  USING (public.is_workspace_member(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Members insert mail links" ON public.mail_links;
CREATE POLICY "Members insert mail links"
  ON public.mail_links FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Members delete own mail links" ON public.mail_links;
CREATE POLICY "Members delete own mail links"
  ON public.mail_links FOR DELETE
  TO authenticated
  USING (
    created_by = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  );

REVOKE ALL ON public.mail_jobs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mail_jobs TO service_role;

REVOKE ALL ON public.mail_idempotency FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.mail_idempotency TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mail_accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mail_messages TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.mail_links TO authenticated;
