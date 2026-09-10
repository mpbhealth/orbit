-- Table-level SELECT still exposed workspace_invitations.token after the policy lockdown.
-- Rollback: GRANT SELECT ON TABLE public.workspace_invitations TO authenticated;

SET lock_timeout = '5s';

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
