-- GO pass: additive objects that leftover 00009/00010/00012/00013/00011/00020
-- files intended to create. Do not replay those numbered files — versions collide
-- with production stamps (00009 is dashboards, etc.).

-- ============================================================================
-- BOARD ITEM HIERARCHY + SCHEDULE
-- ============================================================================

ALTER TABLE public.board_items
  ADD COLUMN IF NOT EXISTS parent_id UUID REFERENCES public.board_items(id) ON DELETE CASCADE;

ALTER TABLE public.board_items
  ADD COLUMN IF NOT EXISTS start_date DATE;

ALTER TABLE public.board_items
  ADD COLUMN IF NOT EXISTS estimated_minutes INTEGER CHECK (estimated_minutes >= 0);

CREATE INDEX IF NOT EXISTS idx_board_items_parent ON public.board_items(parent_id);
CREATE INDEX IF NOT EXISTS idx_board_items_parent_position ON public.board_items(parent_id, position);

CREATE OR REPLACE FUNCTION public.get_subitems(p_item_id UUID)
RETURNS SETOF public.board_items
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT * FROM public.board_items
  WHERE parent_id = p_item_id
  ORDER BY position ASC;
$$;

CREATE OR REPLACE FUNCTION public.check_parent_not_circular()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.board_items
    WHERE id = NEW.parent_id AND board_id = NEW.board_id
  ) THEN
    RAISE EXCEPTION 'Parent item must be in the same board';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.board_items
    WHERE id = NEW.parent_id AND parent_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Cannot create subitems of subitems (max 1 level of nesting)';
  END IF;

  IF NEW.parent_id = NEW.id THEN
    RAISE EXCEPTION 'Item cannot be its own parent';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_board_items_parent ON public.board_items;
CREATE TRIGGER check_board_items_parent
  BEFORE INSERT OR UPDATE OF parent_id ON public.board_items
  FOR EACH ROW EXECUTE FUNCTION public.check_parent_not_circular();

-- ============================================================================
-- DEPENDENCIES
-- ============================================================================

DO $$
BEGIN
  CREATE TYPE public.dependency_type AS ENUM ('blocks', 'blocked_by', 'relates_to');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.item_dependencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_item_id UUID NOT NULL REFERENCES public.board_items(id) ON DELETE CASCADE,
  target_item_id UUID NOT NULL REFERENCES public.board_items(id) ON DELETE CASCADE,
  type public.dependency_type NOT NULL DEFAULT 'blocks',
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_item_id, target_item_id)
);

CREATE INDEX IF NOT EXISTS idx_item_dependencies_source ON public.item_dependencies(source_item_id);
CREATE INDEX IF NOT EXISTS idx_item_dependencies_target ON public.item_dependencies(target_item_id);

CREATE OR REPLACE FUNCTION public.check_dependency_not_self()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.source_item_id = NEW.target_item_id THEN
    RAISE EXCEPTION 'Item cannot depend on itself';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.board_items s, public.board_items t
    WHERE s.id = NEW.source_item_id
      AND t.id = NEW.target_item_id
      AND s.board_id = t.board_id
  ) THEN
    RAISE EXCEPTION 'Dependencies must be between items in the same board';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS check_item_dependencies_self ON public.item_dependencies;
CREATE TRIGGER check_item_dependencies_self
  BEFORE INSERT OR UPDATE ON public.item_dependencies
  FOR EACH ROW EXECUTE FUNCTION public.check_dependency_not_self();

ALTER TABLE public.item_dependencies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view dependencies for accessible items" ON public.item_dependencies;
CREATE POLICY "Users can view dependencies for accessible items"
  ON public.item_dependencies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.board_items bi
      JOIN public.boards b ON b.id = bi.board_id
      WHERE bi.id = item_dependencies.source_item_id
        AND public.is_workspace_member(b.workspace_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can create dependencies for editable items" ON public.item_dependencies;
CREATE POLICY "Users can create dependencies for editable items"
  ON public.item_dependencies FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.board_items bi
      JOIN public.boards b ON b.id = bi.board_id
      WHERE bi.id = source_item_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can delete dependencies for editable items" ON public.item_dependencies;
CREATE POLICY "Users can delete dependencies for editable items"
  ON public.item_dependencies FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.board_items bi
      JOIN public.boards b ON b.id = bi.board_id
      WHERE bi.id = item_dependencies.source_item_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

-- ============================================================================
-- TIME ENTRIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.time_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES public.board_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  description TEXT,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  is_running BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_time_entries_item ON public.time_entries(item_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_user ON public.time_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_time_entries_running
  ON public.time_entries(user_id, is_running)
  WHERE is_running = true;

DROP TRIGGER IF EXISTS update_time_entries_updated_at ON public.time_entries;
CREATE TRIGGER update_time_entries_updated_at
  BEFORE UPDATE ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.time_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view time entries for accessible items" ON public.time_entries;
CREATE POLICY "Users can view time entries for accessible items"
  ON public.time_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.board_items bi
      JOIN public.boards b ON b.id = bi.board_id
      WHERE bi.id = time_entries.item_id
        AND public.is_workspace_member(b.workspace_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can create their own time entries" ON public.time_entries;
CREATE POLICY "Users can create their own time entries"
  ON public.time_entries FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.board_items bi
      JOIN public.boards b ON b.id = bi.board_id
      WHERE bi.id = item_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Users can update their own time entries" ON public.time_entries;
CREATE POLICY "Users can update their own time entries"
  ON public.time_entries FOR UPDATE
  TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can delete their own time entries" ON public.time_entries;
CREATE POLICY "Users can delete their own time entries"
  ON public.time_entries FOR DELETE
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- ============================================================================
-- OUTBOUND WEBHOOKS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  events TEXT[] NOT NULL,
  secret TEXT,
  is_enabled BOOLEAN DEFAULT true,
  headers JSONB DEFAULT '{}',
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id UUID NOT NULL REFERENCES public.webhooks(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  payload JSONB NOT NULL,
  response_status INTEGER,
  response_body TEXT,
  error TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_webhooks_workspace ON public.webhooks(workspace_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_webhook ON public.webhook_logs(webhook_id);

DROP TRIGGER IF EXISTS update_webhooks_updated_at ON public.webhooks;
CREATE TRIGGER update_webhooks_updated_at
  BEFORE UPDATE ON public.webhooks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

ALTER TABLE public.webhooks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Workspace admins can view webhooks" ON public.webhooks;
CREATE POLICY "Workspace admins can view webhooks"
  ON public.webhooks FOR SELECT
  TO authenticated
  USING (public.can_manage_workspace(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Workspace admins can create webhooks" ON public.webhooks;
CREATE POLICY "Workspace admins can create webhooks"
  ON public.webhooks FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_manage_workspace(workspace_id, (SELECT auth.uid()))
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS "Workspace admins can update webhooks" ON public.webhooks;
CREATE POLICY "Workspace admins can update webhooks"
  ON public.webhooks FOR UPDATE
  TO authenticated
  USING (public.can_manage_workspace(workspace_id, (SELECT auth.uid())))
  WITH CHECK (public.can_manage_workspace(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Workspace admins can delete webhooks" ON public.webhooks;
CREATE POLICY "Workspace admins can delete webhooks"
  ON public.webhooks FOR DELETE
  TO authenticated
  USING (public.can_manage_workspace(workspace_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Webhook logs viewable by admins" ON public.webhook_logs;
CREATE POLICY "Webhook logs viewable by admins"
  ON public.webhook_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.webhooks w
      WHERE w.id = webhook_logs.webhook_id
        AND public.can_manage_workspace(w.workspace_id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Service role can insert webhook logs" ON public.webhook_logs;
CREATE POLICY "Service role can insert webhook logs"
  ON public.webhook_logs FOR INSERT
  TO service_role
  WITH CHECK (true);

-- ============================================================================
-- PUBLIC FORMS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.public_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.boards(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  slug TEXT NOT NULL UNIQUE,
  fields JSONB NOT NULL DEFAULT '[]',
  target_group_id UUID REFERENCES public.board_groups(id) ON DELETE SET NULL,
  default_assignee_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_enabled BOOLEAN DEFAULT true,
  requires_captcha BOOLEAN DEFAULT false,
  thank_you_message TEXT DEFAULT 'Thank you for your submission!',
  notify_on_submission BOOLEAN DEFAULT true,
  submission_count INTEGER DEFAULT 0,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES public.public_forms(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  item_id UUID REFERENCES public.board_items(id) ON DELETE SET NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_public_forms_board ON public.public_forms(board_id);
CREATE INDEX IF NOT EXISTS idx_public_forms_slug ON public.public_forms(slug);

DROP TRIGGER IF EXISTS update_public_forms_updated_at ON public.public_forms;
CREATE TRIGGER update_public_forms_updated_at
  BEFORE UPDATE ON public.public_forms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

CREATE OR REPLACE FUNCTION public.increment_form_submission_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.public_forms
  SET submission_count = submission_count + 1
  WHERE id = NEW.form_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_form_submission ON public.form_submissions;
CREATE TRIGGER on_form_submission
  AFTER INSERT ON public.form_submissions
  FOR EACH ROW EXECUTE FUNCTION public.increment_form_submission_count();

ALTER TABLE public.public_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Board editors can view forms" ON public.public_forms;
CREATE POLICY "Board editors can view forms"
  ON public.public_forms FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = public_forms.board_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Board editors can create forms" ON public.public_forms;
CREATE POLICY "Board editors can create forms"
  ON public.public_forms FOR INSERT
  TO authenticated
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = board_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Board editors can update forms" ON public.public_forms;
CREATE POLICY "Board editors can update forms"
  ON public.public_forms FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = public_forms.board_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = public_forms.board_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Board editors can delete forms" ON public.public_forms;
CREATE POLICY "Board editors can delete forms"
  ON public.public_forms FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = public_forms.board_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS "Form managers can view submissions" ON public.form_submissions;
CREATE POLICY "Form managers can view submissions"
  ON public.form_submissions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.public_forms f
      JOIN public.boards b ON b.id = f.board_id
      WHERE f.id = form_submissions.form_id
        AND public.can_edit_board_items(b.id, (SELECT auth.uid()))
    )
  );

CREATE OR REPLACE FUNCTION public.get_public_form_by_slug(p_slug TEXT)
RETURNS TABLE (
  id UUID,
  name TEXT,
  description TEXT,
  fields JSONB,
  requires_captcha BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pf.id, pf.name, pf.description, pf.fields, pf.requires_captcha
  FROM public.public_forms pf
  WHERE pf.slug = p_slug
    AND pf.is_enabled = true;
$$;

CREATE OR REPLACE FUNCTION public.submit_public_form(
  p_form_id UUID,
  p_data JSONB,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_form public.public_forms;
  v_board public.boards;
  v_item_id UUID;
  v_item_name TEXT;
  v_group_id UUID;
  v_position INTEGER;
  v_field JSONB;
  v_column_id UUID;
  v_cell_value JSONB;
BEGIN
  SELECT * INTO v_form FROM public.public_forms WHERE id = p_form_id AND is_enabled = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Form not found or disabled';
  END IF;

  SELECT * INTO v_board FROM public.boards WHERE id = v_form.board_id;

  v_group_id := v_form.target_group_id;
  IF v_group_id IS NULL THEN
    SELECT id INTO v_group_id FROM public.board_groups
    WHERE board_id = v_board.id
    ORDER BY position
    LIMIT 1;
  END IF;

  v_item_name := COALESCE(
    (
      SELECT p_data ->> (f->>'key')
      FROM jsonb_array_elements(v_form.fields) f
      WHERE f->>'type' = 'text'
      LIMIT 1
    ),
    'Form Submission'
  );

  SELECT COALESCE(MAX(position), -1) + 1 INTO v_position
  FROM public.board_items
  WHERE group_id = v_group_id AND deleted_at IS NULL;

  INSERT INTO public.board_items (
    board_id, group_id, name, position, assignee_id, created_by
  ) VALUES (
    v_board.id, v_group_id, v_item_name, v_position, v_form.default_assignee_id, v_form.created_by
  )
  RETURNING id INTO v_item_id;

  FOR v_field IN SELECT * FROM jsonb_array_elements(v_form.fields)
  LOOP
    SELECT id INTO v_column_id
    FROM public.board_columns
    WHERE board_id = v_board.id AND key = v_field->>'column_key';

    IF v_column_id IS NOT NULL AND p_data ? (v_field->>'key') THEN
      CASE v_field->>'type'
        WHEN 'text' THEN
          v_cell_value := jsonb_build_object('value', p_data ->> (v_field->>'key'));
        WHEN 'number' THEN
          v_cell_value := jsonb_build_object('value', (p_data ->> (v_field->>'key'))::numeric);
        WHEN 'date' THEN
          v_cell_value := jsonb_build_object('value', p_data ->> (v_field->>'key'));
        WHEN 'checkbox' THEN
          v_cell_value := jsonb_build_object('checked', (p_data ->> (v_field->>'key'))::boolean);
        ELSE
          v_cell_value := p_data -> (v_field->>'key');
      END CASE;

      INSERT INTO public.item_cells (item_id, column_id, value, updated_by)
      VALUES (v_item_id, v_column_id, v_cell_value, v_form.created_by);
    END IF;
  END LOOP;

  INSERT INTO public.form_submissions (form_id, data, item_id, ip_address, user_agent)
  VALUES (p_form_id, p_data, v_item_id, p_ip_address, p_user_agent);

  RETURN v_item_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_form_by_slug(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.submit_public_form(UUID, JSONB, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_form_by_slug(TEXT) TO anon, service_role;
GRANT EXECUTE ON FUNCTION public.submit_public_form(UUID, JSONB, TEXT, TEXT) TO anon, service_role;

-- ============================================================================
-- AUDIT LOGS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  entity_type TEXT,
  entity_id UUID,
  metadata JSONB DEFAULT '{}',
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_workspace ON public.audit_logs(workspace_id, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins can read audit logs" ON public.audit_logs;
CREATE POLICY "Super admins can read audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_super_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Users can see own actions" ON public.audit_logs;
CREATE POLICY "Users can see own actions"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can insert own audit logs" ON public.audit_logs;
CREATE POLICY "Users can insert own audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Service role can insert audit logs" ON public.audit_logs;
CREATE POLICY "Service role can insert audit logs"
  ON public.audit_logs FOR INSERT
  TO service_role
  WITH CHECK (true);

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT INSERT ON public.audit_logs TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.item_dependencies TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.time_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.webhooks TO authenticated;
GRANT SELECT, INSERT ON public.webhook_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.public_forms TO authenticated;
GRANT SELECT, INSERT ON public.form_submissions TO authenticated;

-- ============================================================================
-- QUICKLINK SHARING COLUMN
-- ============================================================================

ALTER TABLE public.quicklink_galaxies
  ADD COLUMN IF NOT EXISTS is_shared BOOLEAN NOT NULL DEFAULT false;

UPDATE public.quicklink_galaxies
SET is_shared = true
WHERE visibility IN ('team', 'workspace')
  AND is_shared = false;

-- ============================================================================
-- PROFILES: stop public enumeration
-- ============================================================================

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can view workspace member profiles" ON public.profiles;
CREATE POLICY "Users can view workspace member profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.workspace_memberships mine
      JOIN public.workspace_memberships theirs
        ON theirs.workspace_id = mine.workspace_id
      WHERE mine.user_id = (SELECT auth.uid())
        AND mine.status = 'active'
        AND theirs.user_id = profiles.id
        AND theirs.status = 'active'
    )
  );

-- ============================================================================
-- LOCK INTERNAL DEFINER HELPERS AWAY FROM ANON
-- ============================================================================

DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'is_workspace_member',
        'is_workspace_owner',
        'is_workspace_admin',
        'can_manage_workspace',
        'workspace_role',
        'is_super_admin',
        'get_workspace_from_board',
        'get_workspace_from_item',
        'can_edit_board',
        'can_edit_board_items',
        'can_comment_board',
        'can_edit_column',
        'can_view_column',
        'can_access_channel',
        'is_channel_member',
        'acknowledge_broadcast',
        'apply_role_template',
        'track_quicklink_click',
        'duplicate_board',
        'soft_delete_board',
        'restore_board',
        'can_view_board'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn.sig);
  END LOOP;
END $$;
