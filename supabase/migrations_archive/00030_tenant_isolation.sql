-- Fail closed: revoke default public/anon grants (TRUNCATE bypasses RLS),
-- force RLS, and require mail links to stay inside one workspace.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'file_objects',
    'assistant_threads',
    'assistant_messages',
    'user_notification_prefs',
    'transactional_email_ledger',
    'mail_accounts',
    'mail_account_secrets',
    'mail_messages',
    'mail_links',
    'mail_jobs',
    'mail_idempotency'
  ]
  LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      CONTINUE;
    END IF;
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon', t);
    EXECUTE format('REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE public.%I FROM authenticated', t);
  END LOOP;
END
$$;

REVOKE ALL ON TABLE public.transactional_email_ledger FROM authenticated;
REVOKE ALL ON TABLE public.mail_account_secrets FROM authenticated;
REVOKE ALL ON TABLE public.mail_jobs FROM authenticated;
REVOKE ALL ON TABLE public.mail_idempotency FROM authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_objects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_threads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_notification_prefs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mail_accounts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mail_messages TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.mail_links TO authenticated;
REVOKE UPDATE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.mail_links FROM authenticated;

DROP POLICY IF EXISTS "Members insert mail links" ON public.mail_links;
CREATE POLICY "Members insert mail links"
  ON public.mail_links FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
    AND EXISTS (
      SELECT 1
      FROM public.mail_messages m
      WHERE m.id = mail_message_id
        AND m.workspace_id = mail_links.workspace_id
    )
    AND EXISTS (
      SELECT 1
      FROM public.board_items i
      JOIN public.boards b ON b.id = i.board_id
      WHERE i.id = item_id
        AND b.workspace_id = mail_links.workspace_id
    )
  );
