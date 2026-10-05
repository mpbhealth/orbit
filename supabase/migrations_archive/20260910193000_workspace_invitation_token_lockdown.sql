-- Invite tokens must not be readable by every workspace member.
-- Rollback: restore the member SELECT policy and GRANT SELECT (token) TO authenticated.

SET lock_timeout = '5s';

DROP POLICY IF EXISTS "Workspace members can view invitations" ON public.workspace_invitations;

DROP POLICY IF EXISTS "Workspace admins can view invitations" ON public.workspace_invitations;
CREATE POLICY "Workspace admins can view invitations"
  ON public.workspace_invitations FOR SELECT
  TO authenticated
  USING (can_manage_workspace(workspace_id, auth.uid()));

REVOKE SELECT ON TABLE public.workspace_invitations FROM authenticated;
GRANT SELECT (
  id,
  workspace_id,
  email,
  role,
  status,
  accounts_invite_id,
  invited_by,
  expires_at,
  accepted_at,
  accepted_user_id,
  created_at
) ON public.workspace_invitations TO authenticated;
