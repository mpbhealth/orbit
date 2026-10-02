-- Phase 4.2: Public Forms
-- External intake forms that create items

-- ============================================================================
-- TABLES
-- ============================================================================

CREATE TABLE public_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  slug TEXT NOT NULL UNIQUE, -- URL-safe identifier
  fields JSONB NOT NULL DEFAULT '[]', -- Array of field definitions
  target_group_id UUID REFERENCES board_groups(id) ON DELETE SET NULL,
  default_assignee_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  is_enabled BOOLEAN DEFAULT true,
  requires_captcha BOOLEAN DEFAULT false,
  thank_you_message TEXT DEFAULT 'Thank you for your submission!',
  notify_on_submission BOOLEAN DEFAULT true,
  submission_count INTEGER DEFAULT 0,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES public_forms(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  item_id UUID REFERENCES board_items(id) ON DELETE SET NULL, -- Created item
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_public_forms_board ON public_forms(board_id);
CREATE INDEX idx_public_forms_slug ON public_forms(slug);
CREATE INDEX idx_public_forms_enabled ON public_forms(is_enabled) WHERE is_enabled = true;
CREATE INDEX idx_form_submissions_form ON form_submissions(form_id);
CREATE INDEX idx_form_submissions_created ON form_submissions(created_at DESC);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

CREATE TRIGGER update_public_forms_updated_at
  BEFORE UPDATE ON public_forms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Increment submission count
CREATE OR REPLACE FUNCTION increment_form_submission_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public_forms 
  SET submission_count = submission_count + 1 
  WHERE id = NEW.form_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_form_submission
  AFTER INSERT ON form_submissions
  FOR EACH ROW EXECUTE FUNCTION increment_form_submission_count();

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

ALTER TABLE public_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE form_submissions ENABLE ROW LEVEL SECURITY;

-- Board editors can manage forms
CREATE POLICY "Board editors can view forms"
  ON public_forms FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM boards b
      WHERE b.id = public_forms.board_id
      AND can_edit_board_items(b.id, auth.uid())
    )
  );

CREATE POLICY "Board editors can create forms"
  ON public_forms FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM boards b
      WHERE b.id = board_id
      AND can_edit_board_items(b.id, auth.uid())
    )
    AND created_by = auth.uid()
  );

CREATE POLICY "Board editors can update forms"
  ON public_forms FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM boards b
      WHERE b.id = public_forms.board_id
      AND can_edit_board_items(b.id, auth.uid())
    )
  );

CREATE POLICY "Board editors can delete forms"
  ON public_forms FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM boards b
      WHERE b.id = public_forms.board_id
      AND can_edit_board_items(b.id, auth.uid())
    )
  );

-- Submissions are viewable by form managers
CREATE POLICY "Form managers can view submissions"
  ON form_submissions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public_forms f
      JOIN boards b ON b.id = f.board_id
      WHERE f.id = form_submissions.form_id
      AND can_edit_board_items(b.id, auth.uid())
    )
  );

-- Public can submit to enabled forms (via API/server function)
-- We'll handle this via SECURITY DEFINER function

-- ============================================================================
-- PUBLIC FORM FUNCTIONS
-- ============================================================================

/**
 * Get public form by slug (for public access)
 */
CREATE OR REPLACE FUNCTION get_public_form_by_slug(p_slug TEXT)
RETURNS TABLE (
  id UUID,
  name TEXT,
  description TEXT,
  fields JSONB,
  requires_captcha BOOLEAN
) AS $$
  SELECT 
    pf.id,
    pf.name,
    pf.description,
    pf.fields,
    pf.requires_captcha
  FROM public_forms pf
  WHERE pf.slug = p_slug
  AND pf.is_enabled = true;
$$ LANGUAGE sql STABLE SECURITY DEFINER;

/**
 * Submit form (creates item from public submission)
 */
CREATE OR REPLACE FUNCTION submit_public_form(
  p_form_id UUID,
  p_data JSONB,
  p_ip_address TEXT DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_form public_forms;
  v_board boards;
  v_item_id UUID;
  v_item_name TEXT;
  v_group_id UUID;
  v_position INTEGER;
  v_submission_id UUID;
  v_field JSONB;
  v_column_id UUID;
  v_cell_value JSONB;
BEGIN
  -- Get form
  SELECT * INTO v_form FROM public_forms WHERE id = p_form_id AND is_enabled = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Form not found or disabled';
  END IF;
  
  -- Get board
  SELECT * INTO v_board FROM boards WHERE id = v_form.board_id;
  
  -- Determine target group
  v_group_id := v_form.target_group_id;
  IF v_group_id IS NULL THEN
    SELECT id INTO v_group_id FROM board_groups 
    WHERE board_id = v_board.id 
    ORDER BY position LIMIT 1;
  END IF;
  
  -- Get item name from data (first text field or default)
  v_item_name := COALESCE(
    (SELECT p_data->>f->>'key' 
     FROM jsonb_array_elements(v_form.fields) f 
     WHERE f->>'type' = 'text' 
     LIMIT 1),
    'Form Submission'
  );
  
  -- Get next position
  SELECT COALESCE(MAX(position), -1) + 1 INTO v_position
  FROM board_items WHERE group_id = v_group_id AND deleted_at IS NULL;
  
  -- Create item
  INSERT INTO board_items (
    board_id,
    group_id,
    name,
    position,
    assignee_id,
    created_by
  ) VALUES (
    v_board.id,
    v_group_id,
    v_item_name,
    v_position,
    v_form.default_assignee_id,
    v_form.created_by
  ) RETURNING id INTO v_item_id;
  
  -- Create cell values for each field
  FOR v_field IN SELECT * FROM jsonb_array_elements(v_form.fields)
  LOOP
    -- Find column by key
    SELECT id INTO v_column_id
    FROM board_columns 
    WHERE board_id = v_board.id AND key = v_field->>'column_key';
    
    IF v_column_id IS NOT NULL AND p_data ? (v_field->>'key') THEN
      -- Transform value based on type
      CASE v_field->>'type'
        WHEN 'text' THEN
          v_cell_value := jsonb_build_object('value', p_data->>v_field->>'key');
        WHEN 'number' THEN
          v_cell_value := jsonb_build_object('value', (p_data->>v_field->>'key')::numeric);
        WHEN 'date' THEN
          v_cell_value := jsonb_build_object('value', p_data->>v_field->>'key');
        WHEN 'checkbox' THEN
          v_cell_value := jsonb_build_object('checked', (p_data->>v_field->>'key')::boolean);
        ELSE
          v_cell_value := p_data->v_field->>'key';
      END CASE;
      
      INSERT INTO item_cells (item_id, column_id, value, updated_by)
      VALUES (v_item_id, v_column_id, v_cell_value, v_form.created_by);
    END IF;
  END LOOP;
  
  -- Log submission
  INSERT INTO form_submissions (form_id, data, item_id, ip_address, user_agent)
  VALUES (p_form_id, p_data, v_item_id, p_ip_address, p_user_agent)
  RETURNING id INTO v_submission_id;
  
  RETURN v_item_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;





