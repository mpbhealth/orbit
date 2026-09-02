-- Restore EXECUTE on RLS helper functions for the authenticated role.
-- These SECURITY DEFINER helpers were locked to postgres/service_role only,
-- which made PostgREST return 403 on workspace_memberships (and any other
-- table whose policy calls them).

GRANT EXECUTE ON FUNCTION public.is_workspace_member(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_owner(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_workspace_admin(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_workspace(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.workspace_role(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_workspace_from_board(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_workspace_from_item(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_board(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_board_items(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_comment_board(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_edit_column(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_column(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_channel(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_channel_member(uuid, uuid) TO authenticated;

-- Session-scoped RPCs called with the user JWT (not service role)
GRANT EXECUTE ON FUNCTION public.acknowledge_broadcast(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_role_template(uuid, station_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.track_quicklink_click(uuid) TO authenticated;
