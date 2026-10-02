-- Map Orbit workspaces to ARYX Accounts orgs (EnrollFlow UUID lives on Accounts).
-- Pending invites are email-keyed; workspace_memberships.user_id still requires an Orbit user.

ALTER TABLE public.workspaces
  ADD COLUMN IF NOT EXISTS accounts_org_id uuid;

CREATE INDEX IF NOT EXISTS idx_workspaces_accounts_org_id
  ON public.workspaces (accounts_org_id)
  WHERE accounts_org_id IS NOT NULL;

COMMENT ON COLUMN public.workspaces.accounts_org_id IS
  'ARYX Accounts organizations.id. That org is identified by EnrollFlow public.organizations.id.';

CREATE TABLE IF NOT EXISTS public.workspace_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.workspace_role NOT NULL DEFAULT 'member',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
  token text NOT NULL DEFAULT encode(gen_random_bytes(24), 'hex'),
  accounts_invite_id uuid,
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  accepted_at timestamptz,
  accepted_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_invitations_token_key
  ON public.workspace_invitations (token);

CREATE UNIQUE INDEX IF NOT EXISTS workspace_invitations_pending_email
  ON public.workspace_invitations (workspace_id, lower(email))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_workspace_invitations_workspace
  ON public.workspace_invitations (workspace_id, status);

ALTER TABLE public.workspace_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_invitations FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.workspace_invitations FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.workspace_invitations TO authenticated;
GRANT ALL ON TABLE public.workspace_invitations TO service_role;

CREATE POLICY "Workspace members can view invitations"
  ON public.workspace_invitations FOR SELECT
  TO authenticated
  USING (is_workspace_member(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can insert invitations"
  ON public.workspace_invitations FOR INSERT
  TO authenticated
  WITH CHECK (can_manage_workspace(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can update invitations"
  ON public.workspace_invitations FOR UPDATE
  TO authenticated
  USING (can_manage_workspace(workspace_id, auth.uid()))
  WITH CHECK (can_manage_workspace(workspace_id, auth.uid()));

CREATE POLICY "Workspace admins can delete invitations"
  ON public.workspace_invitations FOR DELETE
  TO authenticated
  USING (can_manage_workspace(workspace_id, auth.uid()));
