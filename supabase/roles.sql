-- Cluster-level roles that exist on the production project but are not part of a
-- schema dump. Applied before migrations on local shadow databases and branches.
-- Created NOLOGIN here: no branch or local database needs to sign in as these roles.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'board_sync_reader') then
    create role board_sync_reader nologin;
  end if;
end
$$;
