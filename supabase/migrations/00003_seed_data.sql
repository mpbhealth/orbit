-- MPB Orbit - Seed Data for Development/Testing
-- This creates sample data for local development

-- Note: In production, user creation should happen through Supabase Auth
-- This seed assumes you've already created a test user via the Auth UI or API
-- with email: test@mpbhealth.com

-- For development, you can create the test user manually in Supabase Dashboard:
-- 1. Go to Authentication > Users
-- 2. Click "Add user"
-- 3. Email: test@mpbhealth.com, Password: testpass123

-- ============================================================================
-- SEED DATA (will be inserted when user signs up and triggers profile creation)
-- ============================================================================

-- The following function can be called to seed data for a specific user
-- Call it after creating the test user: SELECT seed_test_data('user-uuid-here');

CREATE OR REPLACE FUNCTION seed_test_data(test_user_id UUID)
RETURNS void AS $$
DECLARE
  ws_id UUID;
  board_id UUID;
  group_todo_id UUID;
  group_progress_id UUID;
  group_done_id UUID;
  col_status_id UUID;
  col_assignee_id UUID;
  col_due_id UUID;
  col_priority_id UUID;
  col_notes_id UUID;
  item1_id UUID;
  item2_id UUID;
  item3_id UUID;
  item4_id UUID;
  item5_id UUID;
BEGIN
  -- Create workspace
  INSERT INTO workspaces (id, name, created_by)
  VALUES (uuid_generate_v4(), 'MPB Health', test_user_id)
  RETURNING id INTO ws_id;

  -- The workspace trigger will auto-add the user as owner
  
  -- Create a board
  INSERT INTO boards (id, workspace_id, name, description, created_by)
  VALUES (
    uuid_generate_v4(), 
    ws_id, 
    'Operations', 
    'Main operations board for tracking tasks and projects',
    test_user_id
  )
  RETURNING id INTO board_id;

  -- The board trigger will auto-create groups and columns
  -- Get the created group IDs
  SELECT id INTO group_todo_id FROM board_groups 
  WHERE board_id = board_id AND name = 'To Do' LIMIT 1;
  
  SELECT id INTO group_progress_id FROM board_groups 
  WHERE board_id = board_id AND name = 'In Progress' LIMIT 1;
  
  SELECT id INTO group_done_id FROM board_groups 
  WHERE board_id = board_id AND name = 'Done' LIMIT 1;

  -- Get column IDs
  SELECT id INTO col_status_id FROM board_columns 
  WHERE board_columns.board_id = seed_test_data.board_id AND key = 'status';
  
  SELECT id INTO col_assignee_id FROM board_columns 
  WHERE board_columns.board_id = seed_test_data.board_id AND key = 'assignee';
  
  SELECT id INTO col_due_id FROM board_columns 
  WHERE board_columns.board_id = seed_test_data.board_id AND key = 'due_date';
  
  SELECT id INTO col_priority_id FROM board_columns 
  WHERE board_columns.board_id = seed_test_data.board_id AND key = 'priority';
  
  SELECT id INTO col_notes_id FROM board_columns 
  WHERE board_columns.board_id = seed_test_data.board_id AND key = 'notes';

  -- Create sample items
  INSERT INTO board_items (id, board_id, group_id, name, position, assignee_id, due_date, created_by)
  VALUES (
    uuid_generate_v4(),
    board_id,
    group_todo_id,
    'Review Q4 budget proposal',
    0,
    test_user_id,
    CURRENT_DATE + INTERVAL '3 days',
    test_user_id
  ) RETURNING id INTO item1_id;

  INSERT INTO board_items (id, board_id, group_id, name, position, created_by)
  VALUES (
    uuid_generate_v4(),
    board_id,
    group_todo_id,
    'Update team documentation',
    1,
    test_user_id
  ) RETURNING id INTO item2_id;

  INSERT INTO board_items (id, board_id, group_id, name, position, assignee_id, due_date, created_by)
  VALUES (
    uuid_generate_v4(),
    board_id,
    group_progress_id,
    'Implement new onboarding flow',
    0,
    test_user_id,
    CURRENT_DATE + INTERVAL '7 days',
    test_user_id
  ) RETURNING id INTO item3_id;

  INSERT INTO board_items (id, board_id, group_id, name, position, created_by)
  VALUES (
    uuid_generate_v4(),
    board_id,
    group_progress_id,
    'Security audit preparation',
    1,
    test_user_id
  ) RETURNING id INTO item4_id;

  INSERT INTO board_items (id, board_id, group_id, name, position, due_date, created_by)
  VALUES (
    uuid_generate_v4(),
    board_id,
    group_done_id,
    'Set up development environment',
    0,
    CURRENT_DATE - INTERVAL '2 days',
    test_user_id
  ) RETURNING id INTO item5_id;

  -- Add cell values for items
  -- Item 1
  INSERT INTO item_cells (item_id, column_id, value, updated_by) VALUES
    (item1_id, col_status_id, '{"optionId": "todo"}'::jsonb, test_user_id),
    (item1_id, col_priority_id, '{"optionId": "high"}'::jsonb, test_user_id),
    (item1_id, col_notes_id, '{"value": "Need to coordinate with finance team"}'::jsonb, test_user_id);

  -- Item 2
  INSERT INTO item_cells (item_id, column_id, value, updated_by) VALUES
    (item2_id, col_status_id, '{"optionId": "todo"}'::jsonb, test_user_id),
    (item2_id, col_priority_id, '{"optionId": "low"}'::jsonb, test_user_id);

  -- Item 3
  INSERT INTO item_cells (item_id, column_id, value, updated_by) VALUES
    (item3_id, col_status_id, '{"optionId": "in_progress"}'::jsonb, test_user_id),
    (item3_id, col_priority_id, '{"optionId": "high"}'::jsonb, test_user_id),
    (item3_id, col_notes_id, '{"value": "Working with design team on mockups"}'::jsonb, test_user_id);

  -- Item 4
  INSERT INTO item_cells (item_id, column_id, value, updated_by) VALUES
    (item4_id, col_status_id, '{"optionId": "in_progress"}'::jsonb, test_user_id),
    (item4_id, col_priority_id, '{"optionId": "medium"}'::jsonb, test_user_id);

  -- Item 5
  INSERT INTO item_cells (item_id, column_id, value, updated_by) VALUES
    (item5_id, col_status_id, '{"optionId": "done"}'::jsonb, test_user_id),
    (item5_id, col_priority_id, '{"optionId": "medium"}'::jsonb, test_user_id);

  -- Add some comments
  INSERT INTO item_comments (item_id, user_id, body) VALUES
    (item1_id, test_user_id, 'Just got the documents from the finance team. Will review tomorrow.'),
    (item3_id, test_user_id, 'Design mockups are looking great! Moving forward with implementation.');

  RAISE NOTICE 'Seed data created successfully!';
  RAISE NOTICE 'Workspace ID: %', ws_id;
  RAISE NOTICE 'Board ID: %', board_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- ALTERNATIVE: Direct seed for testing (requires manual user creation first)
-- ============================================================================

-- After creating a user via Supabase Auth, run:
-- SELECT seed_test_data('your-user-uuid-here');

-- Or use the Supabase Dashboard SQL editor to insert data directly

