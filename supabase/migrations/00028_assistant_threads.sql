-- Conversational assistant threads. Tool calls log on existing ai_runs.

ALTER TYPE public.ai_action ADD VALUE IF NOT EXISTS 'chat_tool';

CREATE TABLE IF NOT EXISTS public.assistant_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assistant_threads_user
  ON public.assistant_threads (workspace_id, user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.assistant_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id uuid NOT NULL REFERENCES public.assistant_threads(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  parts jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assistant_messages_thread
  ON public.assistant_messages (thread_id, created_at);

ALTER TABLE public.assistant_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_threads FORCE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_messages FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own assistant threads" ON public.assistant_threads;
CREATE POLICY "Users manage own assistant threads"
  ON public.assistant_threads FOR ALL
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND public.is_workspace_member(workspace_id, (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Users manage own assistant messages" ON public.assistant_messages;
CREATE POLICY "Users manage own assistant messages"
  ON public.assistant_messages FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assistant_threads t
      WHERE t.id = assistant_messages.thread_id
        AND t.user_id = (SELECT auth.uid())
        AND public.is_workspace_member(t.workspace_id, (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assistant_threads t
      WHERE t.id = assistant_messages.thread_id
        AND t.user_id = (SELECT auth.uid())
        AND public.is_workspace_member(t.workspace_id, (SELECT auth.uid()))
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_threads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_messages TO authenticated;
