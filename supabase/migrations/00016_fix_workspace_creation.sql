-- Fix workspace creation RLS issue
-- The trigger that adds the creator as owner needs to bypass RLS

-- First, ensure the trigger function runs as superuser (SECURITY DEFINER already set)
-- The issue is that RLS is evaluated even for SECURITY DEFINER functions unless
-- the function is owned by a superuser or we explicitly bypass RLS

-- Drop and recreate the function to ensure it bypasses RLS
DROP TRIGGER IF EXISTS on_workspace_created ON workspaces;
DROP FUNCTION IF EXISTS add_workspace_owner();

-- Recreate the function with SET search_path for security
CREATE OR REPLACE FUNCTION add_workspace_owner()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert membership directly, bypassing RLS with SECURITY DEFINER
  INSERT INTO workspace_memberships (workspace_id, user_id, role, status)
  VALUES (NEW.id, NEW.created_by, 'owner', 'active');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recreate the trigger
CREATE TRIGGER on_workspace_created
  AFTER INSERT ON workspaces
  FOR EACH ROW EXECUTE FUNCTION add_workspace_owner();

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION add_workspace_owner() TO authenticated;

-- Alternative approach: Add a policy that allows users to insert their own membership
-- when they just created the workspace (they are the created_by)
-- This is a fallback in case the trigger doesn't work as expected

CREATE POLICY "Workspace creator can add self as owner"
  ON workspace_memberships FOR INSERT
  WITH CHECK (
    -- User is inserting themselves
    auth.uid() = user_id
    -- And they are the creator of the workspace
    AND EXISTS (
      SELECT 1 FROM workspaces
      WHERE id = workspace_id
      AND created_by = auth.uid()
    )
    -- And they're being added as owner
    AND role = 'owner'
  );




