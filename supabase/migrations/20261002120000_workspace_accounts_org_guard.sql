-- Guard workspaces.accounts_org_id: only Orbit's server may set or change it.
--
-- The column decides which ARYX Accounts org a workspace belongs to, and an
-- Orbit invitation activates when someone signs in from that org. The
-- workspaces INSERT policy lets any signed-in user create a workspace, and the
-- UPDATE policy lets its owner edit it, so without this guard a user could
-- point their own workspace at any ARYX org straight through the REST API and
-- have their invitations activate silently for that org's members.
--
-- After this migration a user session (roles `authenticated` / `anon`) can
-- neither insert a workspace with accounts_org_id set nor change it. The
-- setWorkspaceAccountsOrg server action writes it with Orbit's service role,
-- after checking the caller is the workspace owner and opened Orbit from that
-- org, as its owner or admin, within the last hour. SECURITY DEFINER functions
-- and the service role are unaffected; no existing one writes this column.
--
-- Writes no data. Re-runnable. Rollback:
--   drop trigger if exists t_workspace_accounts_org_guard on public.workspaces;
--   drop function if exists public.guard_workspace_accounts_org();

create or replace function public.guard_workspace_accounts_org()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and new.accounts_org_id is not null then
      raise exception 'workspaces.accounts_org_id is set by Orbit''s server only'
        using errcode = '42501';
    end if;
    if tg_op = 'UPDATE' and new.accounts_org_id is distinct from old.accounts_org_id then
      raise exception 'workspaces.accounts_org_id is set by Orbit''s server only'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.guard_workspace_accounts_org() from public, anon, authenticated;

drop trigger if exists t_workspace_accounts_org_guard on public.workspaces;
create trigger t_workspace_accounts_org_guard
  before insert or update of accounts_org_id on public.workspaces
  for each row execute function public.guard_workspace_accounts_org();

comment on function public.guard_workspace_accounts_org() is
  'Refuses accounts_org_id writes from user sessions; only Orbit''s server (service role) links a workspace to an ARYX Accounts org.';
