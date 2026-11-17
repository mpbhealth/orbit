


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

-- Cluster-level role that production already has and this schema grants to.
-- Branch builds do not load supabase/roles.sql, so create it here if missing.
-- NOLOGIN: no branch or local database needs to sign in as it.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'board_sync_reader') THEN
    CREATE ROLE "board_sync_reader" NOLOGIN;
  END IF;
END
$$;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."action_type" AS ENUM (
    'created',
    'updated',
    'deleted'
);


ALTER TYPE "public"."action_type" OWNER TO "postgres";


CREATE TYPE "public"."ai_action" AS ENUM (
    'summarize',
    'daily_digest',
    'generate_tasks',
    'risk_radar',
    'automation_from_english',
    'rewrite',
    'chat_tool'
);


ALTER TYPE "public"."ai_action" OWNER TO "postgres";


CREATE TYPE "public"."automation_status" AS ENUM (
    'pending',
    'running',
    'success',
    'failed'
);


ALTER TYPE "public"."automation_status" OWNER TO "postgres";


CREATE TYPE "public"."board_role" AS ENUM (
    'admin',
    'member',
    'viewer'
);


ALTER TYPE "public"."board_role" OWNER TO "postgres";


CREATE TYPE "public"."board_visibility" AS ENUM (
    'workspace',
    'private',
    'shareable'
);


ALTER TYPE "public"."board_visibility" OWNER TO "postgres";


CREATE TYPE "public"."broadcast_priority" AS ENUM (
    'info',
    'warning',
    'critical',
    'celebration'
);


ALTER TYPE "public"."broadcast_priority" OWNER TO "postgres";


CREATE TYPE "public"."broadcast_status" AS ENUM (
    'draft',
    'active',
    'expired',
    'archived'
);


ALTER TYPE "public"."broadcast_status" OWNER TO "postgres";


CREATE TYPE "public"."channel_type" AS ENUM (
    'public',
    'private',
    'board',
    'item',
    'dm'
);


ALTER TYPE "public"."channel_type" OWNER TO "postgres";


CREATE TYPE "public"."column_type" AS ENUM (
    'text',
    'number',
    'status',
    'date',
    'person',
    'checkbox',
    'tags',
    'link',
    'long_text',
    'dropdown',
    'email',
    'phone',
    'file',
    'rating',
    'timeline',
    'hour',
    'week',
    'location',
    'formula',
    'connect',
    'mirror',
    'doc'
);


ALTER TYPE "public"."column_type" OWNER TO "postgres";


CREATE TYPE "public"."dependency_type" AS ENUM (
    'blocks',
    'blocked_by',
    'relates_to'
);


ALTER TYPE "public"."dependency_type" OWNER TO "postgres";


CREATE TYPE "public"."entity_type" AS ENUM (
    'item',
    'cell',
    'comment',
    'attachment',
    'member',
    'board',
    'group'
);


ALTER TYPE "public"."entity_type" OWNER TO "postgres";


CREATE TYPE "public"."integration_level" AS ENUM (
    'warp_link',
    'read_connector',
    'write_connector'
);


ALTER TYPE "public"."integration_level" OWNER TO "postgres";


CREATE TYPE "public"."membership_status" AS ENUM (
    'active',
    'pending',
    'inactive'
);


ALTER TYPE "public"."membership_status" OWNER TO "postgres";


CREATE TYPE "public"."notification_type" AS ENUM (
    'mention',
    'assignment',
    'status_change',
    'due_soon',
    'comment'
);


ALTER TYPE "public"."notification_type" OWNER TO "postgres";


CREATE TYPE "public"."presence_status" AS ENUM (
    'online',
    'away',
    'busy',
    'offline'
);


ALTER TYPE "public"."presence_status" OWNER TO "postgres";


CREATE TYPE "public"."quicklink_visibility" AS ENUM (
    'personal',
    'team',
    'workspace'
);


ALTER TYPE "public"."quicklink_visibility" OWNER TO "postgres";


CREATE TYPE "public"."station_role" AS ENUM (
    'concierge',
    'sales',
    'accounting',
    'it',
    'leadership',
    'custom'
);


ALTER TYPE "public"."station_role" OWNER TO "postgres";


CREATE TYPE "public"."view_visibility" AS ENUM (
    'private',
    'shared'
);


ALTER TYPE "public"."view_visibility" OWNER TO "postgres";


CREATE TYPE "public"."workspace_role" AS ENUM (
    'owner',
    'admin',
    'member',
    'viewer'
);


ALTER TYPE "public"."workspace_role" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."acknowledge_broadcast"("p_broadcast_id" "uuid", "p_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO broadcast_acknowledgements (broadcast_id, user_id)
  VALUES (p_broadcast_id, p_user_id)
  ON CONFLICT (broadcast_id, user_id) DO NOTHING;
  
  UPDATE broadcasts
  SET acknowledgement_count = acknowledgement_count + 1
  WHERE id = p_broadcast_id;
END;
$$;


ALTER FUNCTION "public"."acknowledge_broadcast"("p_broadcast_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_workspace_owner"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO workspace_memberships (workspace_id, user_id, role, status)
  VALUES (NEW.id, NEW.created_by, 'owner', 'active');
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."add_workspace_owner"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."apply_role_template"("p_station_id" "uuid", "p_role" "public"."station_role") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_template RECORD;
  v_user_id UUID;
  v_workspace_id UUID;
  v_galaxy_id UUID;
  v_galaxy JSONB;
  v_widget JSONB;
BEGIN
  -- Get template
  SELECT * INTO v_template FROM role_templates WHERE role = p_role;
  
  IF v_template IS NULL THEN
    RETURN;
  END IF;
  
  -- Get station info
  SELECT user_id, workspace_id INTO v_user_id, v_workspace_id
  FROM user_stations WHERE id = p_station_id;
  
  -- Update station layout
  UPDATE user_stations
  SET layout_config = v_template.default_layout,
      role_template = p_role
  WHERE id = p_station_id;
  
  -- Create default galaxies
  FOR v_galaxy IN SELECT * FROM jsonb_array_elements(v_template.default_galaxies)
  LOOP
    INSERT INTO quicklink_galaxies (user_id, workspace_id, name, description, icon, color, visibility, created_by)
    VALUES (
      v_user_id,
      NULL,
      v_galaxy->>'name',
      v_galaxy->>'description',
      COALESCE(v_galaxy->>'icon', 'folder'),
      COALESCE(v_galaxy->>'color', 'cyan'),
      'personal',
      v_user_id
    )
    RETURNING id INTO v_galaxy_id;
    
    -- Create default links for galaxy
    IF v_galaxy->'links' IS NOT NULL THEN
      INSERT INTO quicklinks (galaxy_id, label, url, icon, position, created_by)
      SELECT 
        v_galaxy_id,
        link->>'label',
        link->>'url',
        link->>'icon',
        (link->>'position')::int,
        v_user_id
      FROM jsonb_array_elements(v_galaxy->'links') AS link;
    END IF;
  END LOOP;
  
  -- Create default widgets
  FOR v_widget IN SELECT * FROM jsonb_array_elements(v_template.default_widgets)
  LOOP
    INSERT INTO station_widgets (station_id, widget_type, zone, position, config, size)
    VALUES (
      p_station_id,
      v_widget->>'widget_type',
      v_widget->>'zone',
      COALESCE((v_widget->>'position')::int, 0),
      COALESCE(v_widget->'config', '{}'::jsonb),
      COALESCE(v_widget->>'size', 'medium')
    );
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."apply_role_template"("p_station_id" "uuid", "p_role" "public"."station_role") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."auto_seed_workspace_tools"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  PERFORM seed_workspace_tools(NEW.id, NEW.created_by);
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."auto_seed_workspace_tools"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."board_list_schema_migrations"() RETURNS TABLE("version" "text", "name" "text")
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
  select m.version::text, m.name::text
  from supabase_migrations.schema_migrations m
  where m.name is not null
  order by m.version;
$$;


ALTER FUNCTION "public"."board_list_schema_migrations"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_access_channel"("ch_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  ch_record RECORD;
BEGIN
  SELECT * INTO ch_record FROM workspace_channels WHERE id = ch_id;
  
  IF ch_record IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Check workspace membership
  IF NOT is_workspace_member(ch_record.workspace_id, uid) THEN
    RETURN FALSE;
  END IF;
  
  -- Public channels are accessible to all workspace members
  IF ch_record.type = 'public' THEN
    RETURN TRUE;
  END IF;
  
  -- Private channels require membership
  RETURN is_channel_member(ch_id, uid);
END;
$$;


ALTER FUNCTION "public"."can_access_channel"("ch_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_comment_board"("b_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  IF public.is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  IF NOT public.can_view_board(b_id, uid) THEN
    RETURN FALSE;
  END IF;

  SELECT workspace_id INTO ws_id FROM public.boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;

  SELECT role::TEXT INTO ws_role FROM public.workspace_memberships
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';

  IF ws_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;

  SELECT * INTO bm FROM public.board_memberships WHERE board_id = b_id AND user_id = uid;
  IF bm IS NOT NULL THEN
    RETURN bm.can_comment;
  END IF;

  RETURN ws_role IN ('member', 'viewer');
END;
$$;


ALTER FUNCTION "public"."can_comment_board"("b_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_edit_board"("b_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  bm RECORD;
BEGIN
  IF public.is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  IF NOT public.can_view_board(b_id, uid) THEN
    RETURN FALSE;
  END IF;

  SELECT workspace_id INTO ws_id FROM public.boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;

  SELECT role::TEXT INTO ws_role FROM public.workspace_memberships
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';

  IF ws_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;

  SELECT * INTO bm FROM public.board_memberships WHERE board_id = b_id AND user_id = uid;
  IF bm IS NOT NULL THEN
    RETURN bm.can_edit;
  END IF;

  RETURN ws_role = 'member';
END;
$$;


ALTER FUNCTION "public"."can_edit_board"("b_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_edit_board_items"("b_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  ws_id UUID;
  ws_role TEXT;
  b_role TEXT;
BEGIN
  IF public.is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  IF NOT public.can_view_board(b_id, uid) THEN
    RETURN FALSE;
  END IF;

  SELECT workspace_id INTO ws_id FROM public.boards WHERE id = b_id;
  IF ws_id IS NULL THEN
    RETURN FALSE;
  END IF;

  SELECT role::TEXT INTO ws_role
  FROM public.workspace_memberships
  WHERE workspace_id = ws_id AND user_id = uid AND status = 'active';

  IF ws_role IN ('owner', 'admin', 'member') THEN
    RETURN TRUE;
  END IF;

  SELECT role::TEXT INTO b_role
  FROM public.board_memberships
  WHERE board_id = b_id AND user_id = uid;

  RETURN b_role IN ('admin', 'member');
END;
$$;


ALTER FUNCTION "public"."can_edit_board_items"("b_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_edit_column"("col_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  b_id UUID;
  ws_id UUID;
  user_role TEXT;
  restriction RECORD;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  -- Get board ID from column
  SELECT board_id INTO b_id FROM board_columns WHERE id = col_id;
  IF b_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get workspace ID
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Check if user can edit the board first
  IF NOT can_edit_board(b_id, uid) THEN RETURN FALSE; END IF;
  
  -- Get user's role
  SELECT COALESCE(bm.role::TEXT, wm.role::TEXT) INTO user_role
  FROM workspace_memberships wm
  LEFT JOIN board_memberships bm ON bm.board_id = b_id AND bm.user_id = uid
  WHERE wm.workspace_id = ws_id AND wm.user_id = uid AND wm.status = 'active';
  
  IF user_role IS NULL THEN RETURN FALSE; END IF;
  
  -- Owners and admins always can edit
  IF user_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;
  
  -- Check column restriction
  SELECT * INTO restriction FROM column_restrictions 
  WHERE column_id = col_id AND role = user_role::board_role;
  
  IF restriction IS NOT NULL THEN
    RETURN restriction.can_edit;
  END IF;
  
  -- Default: members can edit
  RETURN user_role = 'member';
END;
$$;


ALTER FUNCTION "public"."can_edit_column"("col_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_manage_workspace"("ws_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT 
    is_super_admin(uid) OR
    EXISTS (
      SELECT 1 FROM workspace_memberships
      WHERE workspace_id = ws_id 
        AND user_id = uid 
        AND status = 'active' 
        AND role IN ('owner', 'admin')
    );
$$;


ALTER FUNCTION "public"."can_manage_workspace"("ws_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_view_board"("b_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.boards b
    WHERE b.id = b_id
      AND (
        public.is_board_guest(b.id, uid)
        OR (
          public.is_workspace_member(b.workspace_id, uid)
          AND (
            b.visibility IS DISTINCT FROM 'private'::public.board_visibility
            OR b.created_by = uid
            OR public.can_manage_workspace(b.workspace_id, uid)
            OR EXISTS (
              SELECT 1
              FROM public.board_memberships m
              WHERE m.board_id = b.id
                AND m.user_id = uid
            )
          )
        )
      )
  );
$$;


ALTER FUNCTION "public"."can_view_board"("b_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_view_column"("col_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  b_id UUID;
  ws_id UUID;
  user_role TEXT;
  restriction RECORD;
BEGIN
  -- Super admins can do everything
  IF is_super_admin(uid) THEN
    RETURN TRUE;
  END IF;

  -- Get board ID from column
  SELECT board_id INTO b_id FROM board_columns WHERE id = col_id;
  IF b_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get workspace ID
  SELECT workspace_id INTO ws_id FROM boards WHERE id = b_id;
  IF ws_id IS NULL THEN RETURN FALSE; END IF;
  
  -- Get user's role (workspace or board level)
  SELECT COALESCE(bm.role::TEXT, wm.role::TEXT) INTO user_role
  FROM workspace_memberships wm
  LEFT JOIN board_memberships bm ON bm.board_id = b_id AND bm.user_id = uid
  WHERE wm.workspace_id = ws_id AND wm.user_id = uid AND wm.status = 'active';
  
  IF user_role IS NULL THEN RETURN FALSE; END IF;
  
  -- Owners and admins always can view
  IF user_role IN ('owner', 'admin') THEN RETURN TRUE; END IF;
  
  -- Check column restriction
  SELECT * INTO restriction FROM column_restrictions 
  WHERE column_id = col_id AND role = user_role::board_role;
  
  IF restriction IS NOT NULL THEN
    RETURN restriction.can_view;
  END IF;
  
  -- Default: all roles can view
  RETURN TRUE;
END;
$$;


ALTER FUNCTION "public"."can_view_column"("col_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_dependency_not_self"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."check_dependency_not_self"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_parent_not_circular"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."check_parent_not_circular"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."compute_signal_expires_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.expires_at := NEW.refreshed_at + (NEW.ttl_seconds || ' seconds')::INTERVAL;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."compute_signal_expires_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_board_channel"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO workspace_channels (workspace_id, name, type, board_id, created_by)
  VALUES (NEW.workspace_id, NEW.name || ' Discussion', 'board', NEW.id, NEW.created_by);
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."create_board_channel"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_board_from_template"("p_template_id" "uuid", "p_board_name" "text", "p_workspace_id" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_template board_templates;
  v_board_id UUID;
  v_created_by UUID;
  v_group_mapping JSONB := '{}';
  v_column_mapping JSONB := '{}';
  v_group JSONB;
  v_column JSONB;
  v_item JSONB;
  v_new_group_id UUID;
  v_new_column_id UUID;
BEGIN
  SELECT * INTO v_template FROM board_templates WHERE id = p_template_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Template not found';
  END IF;

  v_created_by := coalesce(auth.uid(), v_template.created_by);
  IF v_created_by IS NULL THEN
    RAISE EXCEPTION 'Template is missing created_by';
  END IF;

  INSERT INTO boards (workspace_id, name, description, created_by)
  VALUES (p_workspace_id, p_board_name, NULL, v_created_by)
  RETURNING id INTO v_board_id;

  DELETE FROM board_groups WHERE board_id = v_board_id;
  DELETE FROM board_columns WHERE board_id = v_board_id;

  FOR v_group IN SELECT * FROM jsonb_array_elements(v_template.template_json->'groups')
  LOOP
    INSERT INTO board_groups (board_id, name, position, color)
    VALUES (
      v_board_id,
      v_group->>'name',
      (v_group->>'position')::INTEGER,
      v_group->>'color'
    )
    RETURNING id INTO v_new_group_id;

    v_group_mapping := v_group_mapping || jsonb_build_object(
      (v_group->>'position')::TEXT, v_new_group_id
    );
  END LOOP;

  FOR v_column IN SELECT * FROM jsonb_array_elements(v_template.template_json->'columns')
  LOOP
    INSERT INTO board_columns (board_id, key, name, type, config, position)
    VALUES (
      v_board_id,
      v_column->>'key',
      v_column->>'name',
      (v_column->>'type')::column_type,
      COALESCE(v_column->'config', '{}'::jsonb),
      (v_column->>'position')::INTEGER
    )
    RETURNING id INTO v_new_column_id;

    v_column_mapping := v_column_mapping || jsonb_build_object(
      v_column->>'key', v_new_column_id
    );
  END LOOP;

  IF v_template.template_json->'sampleItems' IS NOT NULL THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(v_template.template_json->'sampleItems')
    LOOP
      DECLARE
        v_new_item_id UUID;
        v_group_index TEXT := (v_item->>'groupIndex')::TEXT;
        v_target_group_id UUID := (v_group_mapping->>v_group_index)::UUID;
        v_cell_key TEXT;
        v_cell_value JSONB;
      BEGIN
        IF v_target_group_id IS NOT NULL THEN
          INSERT INTO board_items (board_id, group_id, name, position, created_by)
          VALUES (
            v_board_id,
            v_target_group_id,
            v_item->>'name',
            0,
            v_created_by
          )
          RETURNING id INTO v_new_item_id;

          FOR v_cell_key, v_cell_value IN SELECT * FROM jsonb_each(v_item->'cells')
          LOOP
            DECLARE
              v_target_column_id UUID := (v_column_mapping->>v_cell_key)::UUID;
            BEGIN
              IF v_target_column_id IS NOT NULL THEN
                INSERT INTO item_cells (item_id, column_id, value, updated_by)
                VALUES (v_new_item_id, v_target_column_id, v_cell_value, v_created_by);
              END IF;
            END;
          END LOOP;
        END IF;
      END;
    END LOOP;
  END IF;

  RETURN v_board_id;
END;
$$;


ALTER FUNCTION "public"."create_board_from_template"("p_template_id" "uuid", "p_board_name" "text", "p_workspace_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_board_columns"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO board_columns (board_id, key, name, type, config, position) VALUES
    (NEW.id, 'status', 'Status', 'status', 
     '{"options": [
       {"id": "todo", "label": "To Do", "color": "#6b7280"},
       {"id": "in_progress", "label": "In Progress", "color": "#f59e0b"},
       {"id": "review", "label": "Review", "color": "#8b5cf6"},
       {"id": "done", "label": "Done", "color": "#10b981"}
     ]}'::jsonb, 0),
    (NEW.id, 'assignee', 'Assignee', 'person', '{}'::jsonb, 1),
    (NEW.id, 'due_date', 'Due Date', 'date', '{}'::jsonb, 2),
    (NEW.id, 'priority', 'Priority', 'status',
     '{"options": [
       {"id": "low", "label": "Low", "color": "#6b7280"},
       {"id": "medium", "label": "Medium", "color": "#f59e0b"},
       {"id": "high", "label": "High", "color": "#ef4444"}
     ]}'::jsonb, 3),
    (NEW.id, 'notes', 'Notes', 'text', '{"maxLength": 1000}'::jsonb, 4);
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."create_default_board_columns"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_board_groups"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO board_groups (board_id, name, position, color) VALUES
    (NEW.id, 'To Do', 0, '#6b7280'),
    (NEW.id, 'In Progress', 1, '#f59e0b'),
    (NEW.id, 'Done', 2, '#10b981');
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."create_default_board_groups"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_channels"("ws_id" "uuid", "creator_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  -- General channel
  INSERT INTO workspace_channels (workspace_id, name, description, type, created_by)
  VALUES (ws_id, 'general', 'General discussions for the workspace', 'public', creator_id);
  
  -- Announcements channel
  INSERT INTO workspace_channels (workspace_id, name, description, type, created_by)
  VALUES (ws_id, 'announcements', 'Important announcements', 'public', creator_id);
END;
$$;


ALTER FUNCTION "public"."create_default_channels"("ws_id" "uuid", "creator_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_dashboard"("p_workspace_id" "uuid", "p_created_by" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_dashboard_id UUID;
BEGIN
  -- Create the dashboard
  INSERT INTO dashboards (workspace_id, name, is_default, created_by)
  VALUES (p_workspace_id, 'Overview', true, p_created_by)
  RETURNING id INTO v_dashboard_id;

  -- Add default widgets
  INSERT INTO dashboard_widgets (dashboard_id, type, config, position, size) VALUES
    (v_dashboard_id, 'overdue_count', '{}', 0, 'small'),
    (v_dashboard_id, 'items_by_status', '{}', 1, 'medium'),
    (v_dashboard_id, 'items_by_assignee', '{}', 2, 'medium'),
    (v_dashboard_id, 'recent_activity', '{}', 3, 'large');

  RETURN v_dashboard_id;
END;
$$;


ALTER FUNCTION "public"."create_default_dashboard"("p_workspace_id" "uuid", "p_created_by" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."duplicate_board"("source_id" "uuid", "new_name" "text", "include_items" boolean DEFAULT true) RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  uid UUID := auth.uid();
  src public.boards%ROWTYPE;
  new_id UUID;
  src_group public.board_groups%ROWTYPE;
  src_column public.board_columns%ROWTYPE;
  src_item public.board_items%ROWTYPE;
  mapped_group UUID;
  mapped_column UUID;
  mapped_item UUID;
  group_map JSONB := '{}'::jsonb;
  column_map JSONB := '{}'::jsonb;
  item_map JSONB := '{}'::jsonb;
  ws_role TEXT;
  copy_name TEXT;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO src
  FROM public.boards
  WHERE id = source_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Board not found';
  END IF;

  IF NOT public.can_view_board(source_id, uid) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  ws_role := public.workspace_role(src.workspace_id, uid);
  IF ws_role IS NULL OR ws_role = 'viewer' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  copy_name := COALESCE(NULLIF(btrim(new_name), ''), src.name || ' (copy)');

  INSERT INTO public.boards (
    workspace_id,
    name,
    description,
    created_by,
    folder_id,
    visibility,
    color,
    icon
  ) VALUES (
    src.workspace_id,
    copy_name,
    src.description,
    uid,
    src.folder_id,
    src.visibility,
    src.color,
    src.icon
  )
  RETURNING id INTO new_id;

  DELETE FROM public.board_groups WHERE board_id = new_id;
  DELETE FROM public.board_columns WHERE board_id = new_id;

  FOR src_group IN
    SELECT * FROM public.board_groups
    WHERE board_id = source_id
      AND deleted_at IS NULL
    ORDER BY position
  LOOP
    INSERT INTO public.board_groups (board_id, name, position, color)
    VALUES (new_id, src_group.name, src_group.position, src_group.color)
    RETURNING id INTO mapped_group;
    group_map := group_map || jsonb_build_object(src_group.id::text, mapped_group::text);
  END LOOP;

  FOR src_column IN
    SELECT * FROM public.board_columns
    WHERE board_id = source_id
    ORDER BY position
  LOOP
    INSERT INTO public.board_columns (board_id, key, name, type, config, position)
    VALUES (new_id, src_column.key, src_column.name, src_column.type, src_column.config, src_column.position)
    RETURNING id INTO mapped_column;
    column_map := column_map || jsonb_build_object(src_column.id::text, mapped_column::text);
  END LOOP;

  IF include_items THEN
    FOR src_item IN
      SELECT * FROM public.board_items
      WHERE board_id = source_id
        AND deleted_at IS NULL
      ORDER BY position
    LOOP
      mapped_group := (group_map ->> src_item.group_id::text)::uuid;
      IF mapped_group IS NULL THEN
        CONTINUE;
      END IF;

      INSERT INTO public.board_items (
        board_id,
        group_id,
        name,
        position,
        assignee_id,
        due_date,
        created_by
      ) VALUES (
        new_id,
        mapped_group,
        src_item.name,
        src_item.position,
        src_item.assignee_id,
        src_item.due_date,
        uid
      )
      RETURNING id INTO mapped_item;
      item_map := item_map || jsonb_build_object(src_item.id::text, mapped_item::text);
    END LOOP;

    INSERT INTO public.item_cells (item_id, column_id, value, updated_by)
    SELECT
      (item_map ->> c.item_id::text)::uuid,
      (column_map ->> c.column_id::text)::uuid,
      c.value,
      uid
    FROM public.item_cells c
    WHERE (item_map ? c.item_id::text)
      AND (column_map ? c.column_id::text);
  END IF;

  INSERT INTO public.board_views (board_id, name, owner_id, visibility, config)
  SELECT
    new_id,
    v.name,
    uid,
    v.visibility,
    v.config
  FROM public.board_views v
  WHERE v.board_id = source_id
    AND (v.visibility = 'shared' OR v.owner_id = uid);

  RETURN new_id;
END;
$$;


ALTER FUNCTION "public"."duplicate_board"("source_id" "uuid", "new_name" "text", "include_items" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_board_from_item"("i_id" "uuid") RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT board_id FROM public.board_items WHERE id = i_id;
$$;


ALTER FUNCTION "public"."get_board_from_item"("i_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_or_create_station"("p_user_id" "uuid", "p_workspace_id" "uuid", "p_role" "public"."station_role" DEFAULT 'custom'::"public"."station_role") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_station_id UUID;
BEGIN
  -- Try to find existing station
  SELECT id INTO v_station_id
  FROM user_stations
  WHERE user_id = p_user_id AND workspace_id = p_workspace_id;
  
  IF v_station_id IS NULL THEN
    -- Create new station with role template defaults
    INSERT INTO user_stations (user_id, workspace_id, role_template)
    VALUES (p_user_id, p_workspace_id, p_role)
    RETURNING id INTO v_station_id;
    
    -- Apply role template if not custom
    IF p_role != 'custom' THEN
      PERFORM apply_role_template(v_station_id, p_role);
    END IF;
  END IF;
  
  RETURN v_station_id;
END;
$$;


ALTER FUNCTION "public"."get_or_create_station"("p_user_id" "uuid", "p_workspace_id" "uuid", "p_role" "public"."station_role") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_public_form_by_slug"("p_slug" "text") RETURNS TABLE("id" "uuid", "name" "text", "description" "text", "fields" "jsonb", "requires_captcha" boolean)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT pf.id, pf.name, pf.description, pf.fields, pf.requires_captcha
  FROM public.public_forms pf
  WHERE pf.slug = p_slug
    AND pf.is_enabled = true;
$$;


ALTER FUNCTION "public"."get_public_form_by_slug"("p_slug" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."board_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "uuid" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "assignee_id" "uuid",
    "due_date" "date",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "version" integer DEFAULT 1 NOT NULL,
    "parent_id" "uuid",
    "start_date" "date",
    "estimated_minutes" integer,
    "external_source" "text",
    "external_id" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "board_items_estimated_minutes_check" CHECK (("estimated_minutes" >= 0))
);


ALTER TABLE "public"."board_items" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_subitems"("p_item_id" "uuid") RETURNS SETOF "public"."board_items"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
  SELECT * FROM public.board_items
  WHERE parent_id = p_item_id
  ORDER BY position ASC;
$$;


ALTER FUNCTION "public"."get_subitems"("p_item_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_tool_signal_value"("ws_id" "uuid", "tool_signal_key" "text") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_value INTEGER;
BEGIN
  SELECT value INTO v_value
  FROM orbit_signal_cache
  WHERE workspace_id = ws_id
  AND signal_key = tool_signal_key
  AND expires_at > NOW();
  
  RETURN COALESCE(v_value, 0);
END;
$$;


ALTER FUNCTION "public"."get_tool_signal_value"("ws_id" "uuid", "tool_signal_key" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_workspace_from_board"("b_id" "uuid") RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT workspace_id FROM boards WHERE id = b_id;
$$;


ALTER FUNCTION "public"."get_workspace_from_board"("b_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_workspace_from_item"("i_id" "uuid") RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT b.workspace_id 
  FROM board_items bi 
  JOIN boards b ON bi.board_id = b.id 
  WHERE bi.id = i_id;
$$;


ALTER FUNCTION "public"."get_workspace_from_item"("i_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_profiles_super_admin"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' and coalesce(new.is_super_admin, false) then
      raise exception 'is_super_admin cannot be set by clients'
        using errcode = '42501';
    elsif tg_op = 'UPDATE' and new.is_super_admin is distinct from old.is_super_admin then
      raise exception 'is_super_admin cannot be changed by clients'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;


ALTER FUNCTION "public"."guard_profiles_super_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    -- Profile already exists, ignore
    RETURN NEW;
  WHEN OTHERS THEN
    -- Log the error but don't fail user creation
    RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_cell_version"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."increment_cell_version"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_form_submission_count"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE public.public_forms
  SET submission_count = submission_count + 1
  WHERE id = NEW.form_id;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."increment_form_submission_count"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $_$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF p_event_name NOT IN ('lesson_complete', 'tour_complete', 'tour_skip') THEN
    RAISE EXCEPTION 'invalid help event';
  END IF;

  IF p_subject_id IS NULL OR p_subject_id !~ '^[a-z0-9][a-z0-9._-]{0,79}$' THEN
    RAISE EXCEPTION 'invalid help subject';
  END IF;

  IF NOT is_workspace_member(p_workspace_id, (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'not a member';
  END IF;

  INSERT INTO public.help_event_counts (workspace_id, day, event_name, subject_id, count)
  VALUES (
    p_workspace_id,
    (timezone('utc', now()))::date,
    p_event_name,
    p_subject_id,
    1
  )
  ON CONFLICT (workspace_id, day, event_name, subject_id)
  DO UPDATE SET count = public.help_event_counts.count + 1;
END;
$_$;


ALTER FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") IS 'Atomically increment a privacy-safe help counter for the caller''s workspace. No user_id stored.';



CREATE OR REPLACE FUNCTION "public"."increment_item_version"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."increment_item_version"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_board_guest"("b_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.board_guests g
    WHERE g.board_id = b_id
      AND g.user_id = uid
      AND g.accepted_at IS NOT NULL
  );
$$;


ALTER FUNCTION "public"."is_board_guest"("b_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_channel_member"("ch_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM channel_memberships
    WHERE channel_id = ch_id AND user_id = uid
  );
END;
$$;


ALTER FUNCTION "public"."is_channel_member"("ch_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_super_admin"("uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT COALESCE(
    (SELECT is_super_admin FROM profiles WHERE id = uid),
    false
  );
$$;


ALTER FUNCTION "public"."is_super_admin"("uid" "uuid") OWNER TO "postgres";


COMMENT ON FUNCTION "public"."is_super_admin"("uid" "uuid") IS 'Check if a user has super admin privileges';



CREATE OR REPLACE FUNCTION "public"."is_workspace_admin"("ws_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM workspace_memberships
    WHERE workspace_id = ws_id
    AND user_id = uid
    AND role IN ('owner', 'admin')
    AND status = 'active'
  );
END;
$$;


ALTER FUNCTION "public"."is_workspace_admin"("ws_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_workspace_guest"("ws_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.board_guests g
    JOIN public.boards b ON b.id = g.board_id
    WHERE b.workspace_id = ws_id
      AND g.user_id = uid
      AND g.accepted_at IS NOT NULL
      AND b.deleted_at IS NULL
  );
$$;


ALTER FUNCTION "public"."is_workspace_guest"("ws_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_workspace_member"("ws_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT 
    is_super_admin(uid) OR
    EXISTS (
      SELECT 1 FROM workspace_memberships
      WHERE workspace_id = ws_id 
        AND user_id = uid 
        AND status = 'active'
    );
$$;


ALTER FUNCTION "public"."is_workspace_member"("ws_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_workspace_owner"("ws_id" "uuid", "uid" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT 
    is_super_admin(uid) OR
    EXISTS (
      SELECT 1 FROM workspace_memberships
      WHERE workspace_id = ws_id 
        AND user_id = uid 
        AND status = 'active' 
        AND role = 'owner'
    );
$$;


ALTER FUNCTION "public"."is_workspace_owner"("ws_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."purge_deleted_records"("days_old" integer DEFAULT 30) RETURNS TABLE("boards_purged" integer, "items_purged" integer, "comments_purged" integer, "attachments_purged" integer)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  cutoff TIMESTAMPTZ := NOW() - (days_old || ' days')::INTERVAL;
  b_count INTEGER;
  i_count INTEGER;
  c_count INTEGER;
  a_count INTEGER;
BEGIN
  -- Delete old attachments
  DELETE FROM item_attachments WHERE deleted_at < cutoff;
  GET DIAGNOSTICS a_count = ROW_COUNT;
  
  -- Delete old comments
  DELETE FROM item_comments WHERE deleted_at < cutoff;
  GET DIAGNOSTICS c_count = ROW_COUNT;
  
  -- Delete old items (will cascade to cells)
  DELETE FROM board_items WHERE deleted_at < cutoff;
  GET DIAGNOSTICS i_count = ROW_COUNT;
  
  -- Delete old boards (will cascade to groups, columns)
  DELETE FROM boards WHERE deleted_at < cutoff;
  GET DIAGNOSTICS b_count = ROW_COUNT;
  
  RETURN QUERY SELECT b_count, i_count, c_count, a_count;
END;
$$;


ALTER FUNCTION "public"."purge_deleted_records"("days_old" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."restore_board"("b_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  uid UUID := auth.uid();
  ws_id UUID;
  owner_id UUID;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT workspace_id, created_by INTO ws_id, owner_id
  FROM public.boards
  WHERE id = b_id;

  IF ws_id IS NULL THEN
    RAISE EXCEPTION 'Board not found';
  END IF;

  IF NOT (
    public.can_manage_workspace(ws_id, uid)
    OR owner_id = uid
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.boards SET deleted_at = NULL WHERE id = b_id;
  UPDATE public.board_groups SET deleted_at = NULL WHERE board_id = b_id;
  UPDATE public.board_items SET deleted_at = NULL WHERE board_id = b_id;
  UPDATE public.item_comments SET deleted_at = NULL
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
  UPDATE public.item_attachments SET deleted_at = NULL
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
END;
$$;


ALTER FUNCTION "public"."restore_board"("b_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."restore_item"("i_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE board_items SET deleted_at = NULL WHERE id = i_id;
  UPDATE item_comments SET deleted_at = NULL WHERE item_id = i_id;
  UPDATE item_attachments SET deleted_at = NULL WHERE item_id = i_id;
END;
$$;


ALTER FUNCTION "public"."restore_item"("i_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."seed_test_data"("test_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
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
  VALUES (gen_random_uuid(), 'MPB Health', test_user_id)
  RETURNING id INTO ws_id;

  -- The workspace trigger will auto-add the user as owner
  
  -- Create a board
  INSERT INTO boards (id, workspace_id, name, description, created_by)
  VALUES (
    gen_random_uuid(), 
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
    gen_random_uuid(),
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
    gen_random_uuid(),
    board_id,
    group_todo_id,
    'Update team documentation',
    1,
    test_user_id
  ) RETURNING id INTO item2_id;

  INSERT INTO board_items (id, board_id, group_id, name, position, assignee_id, due_date, created_by)
  VALUES (
    gen_random_uuid(),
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
    gen_random_uuid(),
    board_id,
    group_progress_id,
    'Security audit preparation',
    1,
    test_user_id
  ) RETURNING id INTO item4_id;

  INSERT INTO board_items (id, board_id, group_id, name, position, due_date, created_by)
  VALUES (
    gen_random_uuid(),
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
$$;


ALTER FUNCTION "public"."seed_test_data"("test_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."seed_workspace_tools"("ws_id" "uuid", "creator_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  -- Insert default categories
  INSERT INTO orbit_tool_categories (workspace_id, key, name, icon, color, position) VALUES
    (ws_id, 'sales', 'Sales', '💼', 'emerald', 1),
    (ws_id, 'concierge', 'Concierge', '🎧', 'cyan', 2),
    (ws_id, 'support', 'Support', '🎫', 'violet', 3),
    (ws_id, 'accounting', 'Accounting', '💰', 'amber', 4),
    (ws_id, 'it', 'IT & DevOps', '🖥️', 'violet', 5),
    (ws_id, 'leadership', 'Leadership', '👑', 'rose', 6),
    (ws_id, 'hr', 'HR & Admin', '📋', 'cyan', 7),
    (ws_id, 'general', 'General', '🔗', 'slate', 8)
  ON CONFLICT (workspace_id, key) DO NOTHING;
  
  -- Insert default placeholder tools (URLs can be updated by admins)
  INSERT INTO orbit_tools (workspace_id, key, name, default_url, emoji, category, target_roles, signal_key, is_pinned_default, position, created_by) VALUES
    -- Sales Tools
    (ws_id, 'crm', 'CRM', '#', '👥', 'sales', ARRAY['sales'], 'leads_total', true, 1, creator_id),
    (ws_id, 'quick_quote', 'Quick Quote', '#', '⚡', 'sales', ARRAY['sales'], 'leads_new', true, 2, creator_id),
    (ws_id, 'plan_compare', 'Plan Comparison', '#', '📊', 'sales', ARRAY['sales'], NULL, false, 3, creator_id),
    (ws_id, 'follow_ups', 'Follow-ups', '#', '📞', 'sales', ARRAY['sales'], 'leads_follow_up', false, 4, creator_id),
    
    -- Concierge Tools
    (ws_id, 'member_portal', 'Member Portal', '#', '👤', 'concierge', ARRAY['concierge'], NULL, true, 1, creator_id),
    (ws_id, 'concierge_queue', 'Service Queue', '#', '📋', 'concierge', ARRAY['concierge'], 'concierge_queue', true, 2, creator_id),
    (ws_id, 'telehealth', 'Telehealth', '#', '🏥', 'concierge', ARRAY['concierge'], NULL, false, 3, creator_id),
    (ws_id, 'knowledge_base', 'Knowledge Base', '#', '📚', 'concierge', ARRAY['concierge'], NULL, false, 4, creator_id),
    (ws_id, 'call_scripts', 'Call Scripts', '#', '📝', 'concierge', ARRAY['concierge'], NULL, false, 5, creator_id),
    
    -- Support Tools
    (ws_id, 'ticket_console', 'Ticket Console', '#', '🎫', 'support', ARRAY['concierge', 'it'], 'tickets_open', true, 1, creator_id),
    (ws_id, 'sla_dashboard', 'SLA Dashboard', '#', '⏱️', 'support', ARRAY['concierge', 'it', 'leadership'], 'tickets_sla_risk', false, 2, creator_id),
    (ws_id, 'macros', 'Response Macros', '#', '📋', 'support', ARRAY['concierge'], NULL, false, 3, creator_id),
    
    -- Accounting Tools
    (ws_id, 'billing_portal', 'Billing Portal', '#', '💳', 'accounting', ARRAY['accounting'], NULL, true, 1, creator_id),
    (ws_id, 'invoices', 'Invoices', '#', '📄', 'accounting', ARRAY['accounting'], NULL, false, 2, creator_id),
    (ws_id, 'expense_reports', 'Expense Reports', '#', '🧾', 'accounting', ARRAY['accounting'], NULL, false, 3, creator_id),
    (ws_id, 'reconciliation', 'Reconciliation', '#', '✅', 'accounting', ARRAY['accounting'], 'accounting_exceptions', false, 4, creator_id),
    (ws_id, 'approvals', 'Approvals', '#', '👍', 'accounting', ARRAY['accounting', 'leadership'], 'approvals_pending', true, 5, creator_id),
    
    -- IT Tools
    (ws_id, 'supabase', 'Supabase', 'https://supabase.com/dashboard', '⚡', 'it', ARRAY['it'], NULL, true, 1, creator_id),
    (ws_id, 'hosting', 'Hosting', '#', '☁️', 'it', ARRAY['it'], NULL, false, 2, creator_id),
    (ws_id, 'monitoring', 'Monitoring', '#', '📈', 'it', ARRAY['it'], 'it_incidents', true, 3, creator_id),
    (ws_id, 'logs', 'Logs', '#', '📜', 'it', ARRAY['it'], NULL, false, 4, creator_id),
    (ws_id, 'repos', 'Repositories', 'https://github.com', '💾', 'it', ARRAY['it'], NULL, false, 5, creator_id),
    
    -- Leadership Tools
    (ws_id, 'kpi_dashboard', 'KPI Dashboard', '#', '📊', 'leadership', ARRAY['leadership'], NULL, true, 1, creator_id),
    (ws_id, 'team_reports', 'Team Reports', '#', '👥', 'leadership', ARRAY['leadership'], NULL, false, 2, creator_id),
    (ws_id, 'announcements', 'Announcements', '#', '📢', 'leadership', ARRAY['leadership'], NULL, true, 3, creator_id),
    (ws_id, 'analytics', 'Analytics', '#', '📈', 'leadership', ARRAY['leadership'], NULL, false, 4, creator_id),
    
    -- HR Tools
    (ws_id, 'hr_portal', 'HR Portal', '#', '📋', 'hr', ARRAY[]::TEXT[], NULL, false, 1, creator_id),
    (ws_id, 'pto_tracker', 'PTO Tracker', '#', '🏖️', 'hr', ARRAY[]::TEXT[], NULL, false, 2, creator_id),
    (ws_id, 'training', 'Training', '#', '🎓', 'hr', ARRAY[]::TEXT[], NULL, false, 3, creator_id),
    
    -- General
    (ws_id, 'company_site', 'MPB Website', 'https://mpbhealth.com', '🌐', 'general', ARRAY[]::TEXT[], NULL, false, 1, creator_id),
    (ws_id, 'intranet', 'Intranet', '#', '🏢', 'general', ARRAY[]::TEXT[], NULL, false, 2, creator_id)
  ON CONFLICT (workspace_id, key) DO NOTHING;
  
  -- Insert default integrations (disabled by default)
  INSERT INTO orbit_integrations (workspace_id, key, name, type, is_enabled, created_by) VALUES
    (ws_id, 'support', 'Support Ticketing', 'both', false, creator_id),
    (ws_id, 'leads', 'Sales Leads', 'both', false, creator_id),
    (ws_id, 'concierge', 'Concierge Queue', 'webhooks_push', false, creator_id),
    (ws_id, 'accounting', 'Accounting System', 'signals_pull', false, creator_id),
    (ws_id, 'it', 'IT Monitoring', 'webhooks_push', false, creator_id)
  ON CONFLICT (workspace_id, key) DO NOTHING;
END;
$$;


ALTER FUNCTION "public"."seed_workspace_tools"("ws_id" "uuid", "creator_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  IF NOT can_manage_workspace(p_workspace_id, (SELECT auth.uid())) THEN
    RAISE EXCEPTION 'not authorized';
  END IF;

  UPDATE public.workspaces
  SET training_mode = p_enabled
  WHERE id = p_workspace_id;

  RETURN FOUND;
END;
$$;


ALTER FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) OWNER TO "postgres";


COMMENT ON FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) IS 'Owner/admin toggle for workspace training_mode. Does not grant general workspace UPDATE.';



CREATE OR REPLACE FUNCTION "public"."soft_delete_board"("b_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  uid UUID := auth.uid();
  ws_id UUID;
  owner_id UUID;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT workspace_id, created_by INTO ws_id, owner_id
  FROM public.boards
  WHERE id = b_id;

  IF ws_id IS NULL THEN
    RAISE EXCEPTION 'Board not found';
  END IF;

  IF NOT (
    public.can_manage_workspace(ws_id, uid)
    OR owner_id = uid
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  UPDATE public.boards SET deleted_at = NOW() WHERE id = b_id;
  UPDATE public.board_groups SET deleted_at = NOW() WHERE board_id = b_id;
  UPDATE public.board_items SET deleted_at = NOW() WHERE board_id = b_id;
  UPDATE public.item_comments SET deleted_at = NOW()
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
  UPDATE public.item_attachments SET deleted_at = NOW()
    WHERE item_id IN (SELECT id FROM public.board_items WHERE board_id = b_id);
END;
$$;


ALTER FUNCTION "public"."soft_delete_board"("b_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."soft_delete_item"("i_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE board_items SET deleted_at = NOW() WHERE id = i_id;
  UPDATE item_comments SET deleted_at = NOW() WHERE item_id = i_id;
  UPDATE item_attachments SET deleted_at = NOW() WHERE item_id = i_id;
END;
$$;


ALTER FUNCTION "public"."soft_delete_item"("i_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."storage_workspace_id"("object_name" "text") RETURNS "uuid"
    LANGUAGE "sql" STABLE
    AS $_$
  SELECT CASE
    WHEN (storage.foldername(object_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN (storage.foldername(object_name))[1]::uuid
    ELSE NULL
  END;
$_$;


ALTER FUNCTION "public"."storage_workspace_id"("object_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."submit_public_form"("p_form_id" "uuid", "p_data" "jsonb", "p_ip_address" "text" DEFAULT NULL::"text", "p_user_agent" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."submit_public_form"("p_form_id" "uuid", "p_data" "jsonb", "p_ip_address" "text", "p_user_agent" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."track_quicklink_click"("p_link_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE quicklinks
  SET click_count = click_count + 1,
      last_clicked_at = NOW()
  WHERE id = p_link_id;
END;
$$;


ALTER FUNCTION "public"."track_quicklink_click"("p_link_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."upsert_signal_cache"("p_workspace_id" "uuid", "p_integration_key" "text", "p_signal_key" "text", "p_value" integer, "p_payload" "jsonb" DEFAULT '{}'::"jsonb", "p_href" "text" DEFAULT NULL::"text", "p_label" "text" DEFAULT NULL::"text", "p_severity" "text" DEFAULT 'info'::"text", "p_ttl_seconds" integer DEFAULT 60) RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_id UUID;
BEGIN
  INSERT INTO orbit_signal_cache (
    workspace_id, integration_key, signal_key, value, payload, href, label, severity, ttl_seconds, refreshed_at
  )
  VALUES (
    p_workspace_id, p_integration_key, p_signal_key, p_value, p_payload, p_href, p_label, p_severity, p_ttl_seconds, NOW()
  )
  ON CONFLICT (workspace_id, integration_key, signal_key)
  DO UPDATE SET
    value = EXCLUDED.value,
    payload = EXCLUDED.payload,
    href = EXCLUDED.href,
    label = EXCLUDED.label,
    severity = EXCLUDED.severity,
    ttl_seconds = EXCLUDED.ttl_seconds,
    refreshed_at = NOW()
  RETURNING id INTO v_id;
  
  RETURN v_id;
END;
$$;


ALTER FUNCTION "public"."upsert_signal_cache"("p_workspace_id" "uuid", "p_integration_key" "text", "p_signal_key" "text", "p_value" integer, "p_payload" "jsonb", "p_href" "text", "p_label" "text", "p_severity" "text", "p_ttl_seconds" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."workspace_role"("ws_id" "uuid", "uid" "uuid") RETURNS "text"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT 
    CASE 
      WHEN is_super_admin(uid) THEN 'owner'
      ELSE (
        SELECT role::TEXT FROM workspace_memberships
        WHERE workspace_id = ws_id 
          AND user_id = uid 
          AND status = 'active'
      )
    END;
$$;


ALTER FUNCTION "public"."workspace_role"("ws_id" "uuid", "uid" "uuid") OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."activity_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "actor_id" "uuid" NOT NULL,
    "entity_type" "public"."entity_type" NOT NULL,
    "entity_id" "uuid" NOT NULL,
    "action" "public"."action_type" NOT NULL,
    "diff" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."activity_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_runs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "action" "public"."ai_action" NOT NULL,
    "entity_type" "text",
    "entity_id" "uuid",
    "input" "jsonb" NOT NULL,
    "output" "jsonb",
    "prompt_hash" "text",
    "model" "text" DEFAULT 'gemini-pro'::"text",
    "tokens_used" integer DEFAULT 0,
    "duration_ms" integer DEFAULT 0,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "error" "jsonb",
    "confirmed_by" "uuid",
    "confirmed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "ai_runs_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'running'::"text", 'success'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."ai_runs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assistant_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "thread_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "parts" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "assistant_messages_role_check" CHECK (("role" = ANY (ARRAY['user'::"text", 'assistant'::"text", 'system'::"text"])))
);

ALTER TABLE ONLY "public"."assistant_messages" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."assistant_messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assistant_threads" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."assistant_threads" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."assistant_threads" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "action" "text" NOT NULL,
    "user_id" "uuid",
    "workspace_id" "uuid",
    "entity_type" "text",
    "entity_id" "uuid",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "ip_address" "inet",
    "user_agent" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."audit_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."automation_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "run_id" "uuid" NOT NULL,
    "event_type" "text" NOT NULL,
    "event_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."automation_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."automation_rules" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "board_id" "uuid",
    "name" "text" NOT NULL,
    "is_enabled" boolean DEFAULT true,
    "trigger" "jsonb" NOT NULL,
    "conditions" "jsonb" DEFAULT '[]'::"jsonb",
    "actions" "jsonb" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."automation_rules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."automation_runs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rule_id" "uuid" NOT NULL,
    "item_id" "uuid",
    "status" "public"."automation_status" DEFAULT 'pending'::"public"."automation_status" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"(),
    "finished_at" timestamp with time zone,
    "error" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."automation_runs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_columns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "type" "public"."column_type" DEFAULT 'text'::"public"."column_type" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."board_columns" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_favorites" (
    "user_id" "uuid" NOT NULL,
    "board_id" "uuid" NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."board_favorites" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_favorites" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_folders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "board_folders_name_len" CHECK ((("char_length"("name") >= 1) AND ("char_length"("name") <= 80)))
);


ALTER TABLE "public"."board_folders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_groups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "color" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone
);


ALTER TABLE "public"."board_groups" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_guests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "user_id" "uuid",
    "token" "text" NOT NULL,
    "invited_by" "uuid" NOT NULL,
    "accepted_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."board_guests" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_guests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_memberships" (
    "board_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "public"."board_role" DEFAULT 'member'::"public"."board_role" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "can_edit" boolean DEFAULT true NOT NULL,
    "can_comment" boolean DEFAULT true NOT NULL,
    "can_view" boolean DEFAULT true NOT NULL
);


ALTER TABLE "public"."board_memberships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "template_json" "jsonb" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."board_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."board_views" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "visibility" "public"."view_visibility" DEFAULT 'private'::"public"."view_visibility" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."board_views" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."boards" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "folder_id" "uuid",
    "visibility" "public"."board_visibility" DEFAULT 'workspace'::"public"."board_visibility" NOT NULL,
    "color" "text",
    "icon" "text",
    "external_source" "text",
    "external_id" "text",
    "position" integer DEFAULT 0 NOT NULL,
    CONSTRAINT "boards_color_hex" CHECK ((("color" IS NULL) OR ("color" ~ '^#[0-9A-Fa-f]{6}$'::"text"))),
    CONSTRAINT "boards_icon_len" CHECK ((("icon" IS NULL) OR ("char_length"("icon") <= 40)))
);


ALTER TABLE "public"."boards" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."broadcast_acknowledgements" (
    "broadcast_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "acknowledged_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."broadcast_acknowledgements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."broadcasts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "body" "text" NOT NULL,
    "priority" "public"."broadcast_priority" DEFAULT 'info'::"public"."broadcast_priority" NOT NULL,
    "target_roles" "text"[] DEFAULT ARRAY[]::"text"[],
    "target_user_ids" "uuid"[] DEFAULT ARRAY[]::"uuid"[],
    "status" "public"."broadcast_status" DEFAULT 'draft'::"public"."broadcast_status" NOT NULL,
    "publish_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "requires_acknowledgement" boolean DEFAULT false,
    "acknowledgement_deadline" timestamp with time zone,
    "attachments" "jsonb" DEFAULT '[]'::"jsonb",
    "action_url" "text",
    "action_label" "text",
    "view_count" integer DEFAULT 0,
    "acknowledgement_count" integer DEFAULT 0,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."broadcasts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."channel_memberships" (
    "channel_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'member'::"text" NOT NULL,
    "is_muted" boolean DEFAULT false,
    "last_read_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "channel_memberships_role_check" CHECK (("role" = ANY (ARRAY['owner'::"text", 'admin'::"text", 'member'::"text"])))
);


ALTER TABLE "public"."channel_memberships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."channel_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "channel_id" "uuid" NOT NULL,
    "author_id" "uuid" NOT NULL,
    "body" "text" NOT NULL,
    "attachments" "jsonb" DEFAULT '[]'::"jsonb",
    "parent_message_id" "uuid",
    "is_edited" boolean DEFAULT false,
    "is_pinned" boolean DEFAULT false,
    "reactions" "jsonb" DEFAULT '{}'::"jsonb",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "body_html" "text"
);


ALTER TABLE "public"."channel_messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."column_restrictions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "column_id" "uuid" NOT NULL,
    "role" "public"."board_role" NOT NULL,
    "can_view" boolean DEFAULT true NOT NULL,
    "can_edit" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."column_restrictions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."dashboard_widgets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "dashboard_id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "size" "text" DEFAULT 'medium'::"text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."dashboard_widgets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."dashboards" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "is_default" boolean DEFAULT false,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."dashboards" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."file_objects" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "owner_type" "text" NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "storage_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "mime_type" "text" DEFAULT 'application/octet-stream'::"text" NOT NULL,
    "size_bytes" bigint DEFAULT 0 NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    CONSTRAINT "file_objects_owner_type_check" CHECK (("owner_type" = ANY (ARRAY['item'::"text", 'item_comment'::"text", 'channel_message'::"text", 'mail_message'::"text", 'broadcast'::"text", 'assistant'::"text"]))),
    CONSTRAINT "file_objects_size_bytes_check" CHECK (("size_bytes" >= 0))
);

ALTER TABLE ONLY "public"."file_objects" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."file_objects" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."form_submissions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "form_id" "uuid" NOT NULL,
    "data" "jsonb" NOT NULL,
    "item_id" "uuid",
    "ip_address" "text",
    "user_agent" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."form_submissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."help_event_counts" (
    "workspace_id" "uuid" NOT NULL,
    "day" "date" DEFAULT ("timezone"('utc'::"text", "now"()))::"date" NOT NULL,
    "event_name" "text" NOT NULL,
    "subject_id" "text" NOT NULL,
    "count" integer DEFAULT 0 NOT NULL,
    CONSTRAINT "help_event_counts_count_chk" CHECK (("count" >= 0)),
    CONSTRAINT "help_event_counts_event_name_chk" CHECK (("event_name" = ANY (ARRAY['lesson_complete'::"text", 'tour_complete'::"text", 'tour_skip'::"text"]))),
    CONSTRAINT "help_event_counts_subject_id_chk" CHECK (("subject_id" ~ '^[a-z0-9][a-z0-9._-]{0,79}$'::"text"))
);

ALTER TABLE ONLY "public"."help_event_counts" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."help_event_counts" OWNER TO "postgres";


COMMENT ON TABLE "public"."help_event_counts" IS 'Daily workspace-scoped Learning Center counters. No user identifiers.';



CREATE TABLE IF NOT EXISTS "public"."import_jobs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "source" "text" DEFAULT 'monday'::"text" NOT NULL,
    "status" "text" DEFAULT 'preview'::"text" NOT NULL,
    "stats" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "import_jobs_status_check" CHECK (("status" = ANY (ARRAY['preview'::"text", 'committing'::"text", 'done'::"text", 'failed'::"text"])))
);

ALTER TABLE ONLY "public"."import_jobs" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."import_jobs" OWNER TO "postgres";


COMMENT ON TABLE "public"."import_jobs" IS 'Workspace dump imports. stats is counts only — no PII.';



CREATE TABLE IF NOT EXISTS "public"."integration_connections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "provider" "text" NOT NULL,
    "level" "public"."integration_level" DEFAULT 'warp_link'::"public"."integration_level" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "encrypted_credentials" "bytea",
    "is_enabled" boolean DEFAULT true,
    "last_sync_at" timestamp with time zone,
    "sync_status" "text" DEFAULT 'idle'::"text",
    "sync_error" "text",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "integration_connections_sync_status_check" CHECK (("sync_status" = ANY (ARRAY['idle'::"text", 'syncing'::"text", 'success'::"text", 'error'::"text"])))
);


ALTER TABLE "public"."integration_connections" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."integration_signals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "connection_id" "uuid" NOT NULL,
    "signal_type" "text" NOT NULL,
    "data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "fetched_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "expires_at" timestamp with time zone NOT NULL
);


ALTER TABLE "public"."integration_signals" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."item_attachments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "item_id" "uuid" NOT NULL,
    "storage_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "mime_type" "text" NOT NULL,
    "size" integer NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone
);


ALTER TABLE "public"."item_attachments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."item_cells" (
    "item_id" "uuid" NOT NULL,
    "column_id" "uuid" NOT NULL,
    "value" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL
);


ALTER TABLE "public"."item_cells" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."item_comments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "item_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "body" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "external_source" "text",
    "external_id" "text",
    "body_html" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."item_comments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."item_dependencies" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "source_item_id" "uuid" NOT NULL,
    "target_item_id" "uuid" NOT NULL,
    "type" "public"."dependency_type" DEFAULT 'blocks'::"public"."dependency_type" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."item_dependencies" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mail_account_secrets" (
    "account_id" "uuid" NOT NULL,
    "refresh_token_encrypted" "text",
    "access_token_encrypted" "text",
    "token_expires_at" timestamp with time zone
);

ALTER TABLE ONLY "public"."mail_account_secrets" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_account_secrets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mail_accounts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "provider" "text" NOT NULL,
    "email" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "scopes" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "sync_cursor" "text",
    "subscription_id" "text",
    "subscription_expires_at" timestamp with time zone,
    "last_sync_at" timestamp with time zone,
    "last_error" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "mail_accounts_provider_check" CHECK (("provider" = ANY (ARRAY['graph'::"text", 'gmail'::"text"]))),
    CONSTRAINT "mail_accounts_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'connected'::"text", 'error'::"text", 'revoked'::"text"])))
);

ALTER TABLE ONLY "public"."mail_accounts" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_accounts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mail_idempotency" (
    "id" "text" NOT NULL,
    "workspace_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."mail_idempotency" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_idempotency" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mail_jobs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "account_id" "uuid",
    "kind" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "run_after" timestamp with time zone DEFAULT "now"() NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL,
    "last_error" "text",
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "mail_jobs_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'running'::"text", 'done'::"text", 'failed'::"text"])))
);

ALTER TABLE ONLY "public"."mail_jobs" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_jobs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mail_links" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "mail_message_id" "uuid" NOT NULL,
    "item_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."mail_links" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_links" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mail_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "account_id" "uuid" NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "provider_message_id" "text" NOT NULL,
    "thread_id" "text",
    "subject" "text",
    "snippet" "text",
    "from_email" "text",
    "from_name" "text",
    "to_emails" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "folder" "text" DEFAULT 'inbox'::"text" NOT NULL,
    "is_read" boolean DEFAULT false NOT NULL,
    "is_draft" boolean DEFAULT false NOT NULL,
    "has_attachments" boolean DEFAULT false NOT NULL,
    "body_text" "text",
    "body_html" "text",
    "sent_at" timestamp with time zone,
    "received_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."mail_messages" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "type" "public"."notification_type" NOT NULL,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_integration_secrets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "integration_id" "uuid" NOT NULL,
    "secret_name" "text" NOT NULL,
    "secret_value" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."orbit_integration_secrets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_integrations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "type" "text" NOT NULL,
    "base_url" "text",
    "signals_endpoint" "text",
    "is_enabled" boolean DEFAULT false,
    "last_sync_at" timestamp with time zone,
    "last_sync_status" "text",
    "last_sync_error" "text",
    "refresh_interval_seconds" integer DEFAULT 60,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "orbit_integrations_last_sync_status_check" CHECK (("last_sync_status" = ANY (ARRAY['success'::"text", 'error'::"text", 'pending'::"text"]))),
    CONSTRAINT "orbit_integrations_type_check" CHECK (("type" = ANY (ARRAY['signals_pull'::"text", 'webhooks_push'::"text", 'both'::"text"])))
);


ALTER TABLE "public"."orbit_integrations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_rituals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "ritual_type" "text" NOT NULL,
    "checklist_items" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "schedule" "jsonb",
    "target_roles" "text"[] DEFAULT ARRAY[]::"text"[],
    "is_enabled" boolean DEFAULT true,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "orbit_rituals_ritual_type_check" CHECK (("ritual_type" = ANY (ARRAY['shift_start'::"text", 'shift_end'::"text", 'standup'::"text", 'weekly_review'::"text", 'custom'::"text"])))
);


ALTER TABLE "public"."orbit_rituals" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_signal_cache" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "integration_key" "text" NOT NULL,
    "signal_key" "text" NOT NULL,
    "value" integer,
    "payload" "jsonb" DEFAULT '{}'::"jsonb",
    "href" "text",
    "label" "text",
    "severity" "text",
    "refreshed_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ttl_seconds" integer DEFAULT 60,
    "expires_at" timestamp with time zone,
    CONSTRAINT "orbit_signal_cache_severity_check" CHECK (("severity" = ANY (ARRAY['info'::"text", 'warning'::"text", 'critical'::"text"])))
);


ALTER TABLE "public"."orbit_signal_cache" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_tool_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "icon" "text" DEFAULT 'folder'::"text",
    "color" "text" DEFAULT 'cyan'::"text",
    "position" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."orbit_tool_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_tools" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "default_url" "text" NOT NULL,
    "icon_url" "text",
    "emoji" "text" DEFAULT '🔗'::"text",
    "color" "text" DEFAULT 'cyan'::"text",
    "category" "text" NOT NULL,
    "target_roles" "text"[] DEFAULT ARRAY[]::"text"[],
    "signal_key" "text",
    "position" integer DEFAULT 0,
    "is_pinned_default" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "orbit_tools_category_check" CHECK (("category" = ANY (ARRAY['sales'::"text", 'concierge'::"text", 'support'::"text", 'accounting'::"text", 'it'::"text", 'leadership'::"text", 'hr'::"text", 'general'::"text"])))
);


ALTER TABLE "public"."orbit_tools" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orbit_webhook_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "integration_key" "text" NOT NULL,
    "event_type" "text" NOT NULL,
    "event_payload" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "source_id" "text",
    "received_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "processed_at" timestamp with time zone,
    "status" "text" DEFAULT 'received'::"text",
    "error_message" "text",
    "request_headers" "jsonb",
    "request_ip" "text",
    CONSTRAINT "orbit_webhook_events_status_check" CHECK (("status" = ANY (ARRAY['received'::"text", 'processing'::"text", 'processed'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."orbit_webhook_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "full_name" "text",
    "avatar_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_super_admin" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON COLUMN "public"."profiles"."is_super_admin" IS 'When true, user has full access to all workspaces and can manage everything';



CREATE TABLE IF NOT EXISTS "public"."public_forms" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "board_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "slug" "text" NOT NULL,
    "fields" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "target_group_id" "uuid",
    "default_assignee_id" "uuid",
    "is_enabled" boolean DEFAULT true,
    "requires_captcha" boolean DEFAULT false,
    "thank_you_message" "text" DEFAULT 'Thank you for your submission!'::"text",
    "notify_on_submission" boolean DEFAULT true,
    "submission_count" integer DEFAULT 0,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."public_forms" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."quicklink_galaxies" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "workspace_id" "uuid",
    "name" "text" NOT NULL,
    "description" "text",
    "icon" "text" DEFAULT 'folder'::"text",
    "color" "text" DEFAULT 'cyan'::"text",
    "position" integer DEFAULT 0 NOT NULL,
    "visibility" "public"."quicklink_visibility" DEFAULT 'personal'::"public"."quicklink_visibility" NOT NULL,
    "is_pinned" boolean DEFAULT false,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_shared" boolean DEFAULT false NOT NULL,
    CONSTRAINT "valid_galaxy_ownership" CHECK ((("user_id" IS NOT NULL) OR ("workspace_id" IS NOT NULL)))
);


ALTER TABLE "public"."quicklink_galaxies" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."quicklinks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "galaxy_id" "uuid" NOT NULL,
    "label" "text" NOT NULL,
    "url" "text" NOT NULL,
    "description" "text",
    "icon" "text",
    "favicon_url" "text",
    "color" "text",
    "position" integer DEFAULT 0 NOT NULL,
    "is_pinned" boolean DEFAULT false,
    "badge_source" "text",
    "badge_count" integer,
    "badge_updated_at" timestamp with time zone,
    "required_roles" "text"[] DEFAULT ARRAY[]::"text"[],
    "click_count" integer DEFAULT 0,
    "last_clicked_at" timestamp with time zone,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."quicklinks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ritual_completions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "ritual_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "completed_items" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "notes" "text",
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ritual_completions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."role_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "role" "public"."station_role" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "default_layout" "jsonb" NOT NULL,
    "default_galaxies" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "default_widgets" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "icon" "text" DEFAULT 'user'::"text" NOT NULL,
    "color" "text" DEFAULT 'cyan'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."role_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."station_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "station_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "ended_at" timestamp with time zone,
    "duration_minutes" integer GENERATED ALWAYS AS (
CASE
    WHEN ("ended_at" IS NOT NULL) THEN ((EXTRACT(epoch FROM ("ended_at" - "started_at")) / (60)::numeric))::integer
    ELSE NULL::integer
END) STORED,
    "notes" "text"
);


ALTER TABLE "public"."station_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."station_widgets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "station_id" "uuid" NOT NULL,
    "widget_type" "text" NOT NULL,
    "zone" "text" NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "size" "text" DEFAULT 'medium'::"text" NOT NULL,
    "is_visible" boolean DEFAULT true,
    "collapsed" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "station_widgets_size_check" CHECK (("size" = ANY (ARRAY['small'::"text", 'medium'::"text", 'large'::"text", 'full'::"text"]))),
    CONSTRAINT "station_widgets_zone_check" CHECK (("zone" = ANY (ARRAY['briefing'::"text", 'alerts'::"text", 'queues'::"text", 'myWork'::"text", 'tools'::"text"])))
);


ALTER TABLE "public"."station_widgets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."time_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "item_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "duration_minutes" integer NOT NULL,
    "description" "text",
    "started_at" timestamp with time zone,
    "ended_at" timestamp with time zone,
    "is_running" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "time_entries_duration_minutes_check" CHECK (("duration_minutes" >= 0))
);


ALTER TABLE "public"."time_entries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."transactional_email_ledger" (
    "idempotency_key" "text" NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "template" "text" NOT NULL,
    "entity_id" "text",
    "user_id" "uuid",
    "provider_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."transactional_email_ledger" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."transactional_email_ledger" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_dock_prefs" (
    "user_id" "uuid" NOT NULL,
    "dock_order" "text"[] DEFAULT ARRAY['quick-add'::"text", 'message'::"text", 'inbox'::"text", 'automations'::"text", 'ai-copilot'::"text", 'search'::"text", 'focus'::"text", 'timer'::"text", 'recorder'::"text"],
    "enabled_actions" "text"[] DEFAULT ARRAY['quick-add'::"text", 'message'::"text", 'inbox'::"text", 'automations'::"text", 'ai-copilot'::"text", 'search'::"text", 'focus'::"text", 'timer'::"text", 'recorder'::"text"],
    "collapsed" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "layout" "jsonb" DEFAULT '{"actions": [], "collapsed": false}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."user_dock_prefs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_help_state" (
    "user_id" "uuid" NOT NULL,
    "completed_lessons" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "completed_tours" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "dismissed_tips" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "checklist" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "completed_lesson_versions" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "onboarding_completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "learn_mode" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."user_help_state" OWNER TO "postgres";


COMMENT ON TABLE "public"."user_help_state" IS 'Per-user Learning Center progress, page tours, dismissed tips, and onboarding completion.';



COMMENT ON COLUMN "public"."user_help_state"."learn_mode" IS 'When true, LearnSpots show hover cards and instruction chips on the live UI.';



CREATE TABLE IF NOT EXISTS "public"."user_notification_prefs" (
    "user_id" "uuid" NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "email_digest" boolean DEFAULT true NOT NULL,
    "email_assignment" boolean DEFAULT false NOT NULL,
    "email_mention" boolean DEFAULT false NOT NULL,
    "email_due_soon" boolean DEFAULT false NOT NULL,
    "email_invite" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."user_notification_prefs" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_notification_prefs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_presence" (
    "user_id" "uuid" NOT NULL,
    "workspace_id" "uuid",
    "status" "public"."presence_status" DEFAULT 'online'::"public"."presence_status" NOT NULL,
    "current_board_id" "uuid",
    "current_item_id" "uuid",
    "last_seen_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_presence" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_stations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "role_template" "public"."station_role" DEFAULT 'custom'::"public"."station_role" NOT NULL,
    "layout_config" "jsonb" DEFAULT '{"theme": "default", "zones": {"alerts": {"widgets": [], "collapsed": false}, "myWork": {"widgets": [], "collapsed": false}, "queues": {"widgets": [], "collapsed": false}, "briefing": {"widgets": [], "collapsed": false}}, "pinnedGalaxies": []}'::"jsonb" NOT NULL,
    "briefing_config" "jsonb" DEFAULT '{"showRisks": true, "showOverdue": true, "showApprovals": true, "showWaitingOn": true, "aiSummaryEnabled": true}'::"jsonb" NOT NULL,
    "last_briefing_at" timestamp with time zone,
    "last_briefing_data" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_stations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webhook_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "webhook_id" "uuid" NOT NULL,
    "event" "text" NOT NULL,
    "payload" "jsonb" NOT NULL,
    "response_status" integer,
    "response_body" "text",
    "error" "text",
    "duration_ms" integer,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."webhook_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webhooks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "url" "text" NOT NULL,
    "events" "text"[] NOT NULL,
    "secret" "text",
    "is_enabled" boolean DEFAULT true,
    "headers" "jsonb" DEFAULT '{}'::"jsonb",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."webhooks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."work_docs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "title" "text" DEFAULT 'Untitled'::"text" NOT NULL,
    "content" "text" DEFAULT ''::"text" NOT NULL,
    "version" integer DEFAULT 1 NOT NULL,
    "created_by" "uuid" NOT NULL,
    "updated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE ONLY "public"."work_docs" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."work_docs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workspace_app_secrets" (
    "workspace_id" "uuid" NOT NULL,
    "kind" "text" NOT NULL,
    "ciphertext" "text" NOT NULL,
    "updated_by" "uuid" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "workspace_app_secrets_kind_check" CHECK (("kind" = ANY (ARRAY['openai_api_key'::"text", 'gemini_api_key'::"text", 'resend_api_key'::"text", 'digest_from_email'::"text", 'graph_client_id'::"text", 'graph_client_secret'::"text", 'gmail_client_id'::"text", 'gmail_client_secret'::"text"])))
);

ALTER TABLE ONLY "public"."workspace_app_secrets" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspace_app_secrets" OWNER TO "postgres";


COMMENT ON TABLE "public"."workspace_app_secrets" IS 'Encrypted workspace overrides for assistant and mailbox apps. Hosting env is the fallback.';



CREATE TABLE IF NOT EXISTS "public"."workspace_channels" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "type" "public"."channel_type" DEFAULT 'public'::"public"."channel_type" NOT NULL,
    "board_id" "uuid",
    "item_id" "uuid",
    "is_archived" boolean DEFAULT false,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "valid_board_channel" CHECK (((("type" = 'board'::"public"."channel_type") AND ("board_id" IS NOT NULL)) OR (("type" = 'item'::"public"."channel_type") AND ("item_id" IS NOT NULL)) OR (("type" = ANY (ARRAY['public'::"public"."channel_type", 'private'::"public"."channel_type", 'dm'::"public"."channel_type"])) AND ("board_id" IS NULL) AND ("item_id" IS NULL))))
);


ALTER TABLE "public"."workspace_channels" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workspace_invitations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "workspace_id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "role" "public"."workspace_role" DEFAULT 'member'::"public"."workspace_role" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "token" "text" DEFAULT "encode"("extensions"."gen_random_bytes"(24), 'hex'::"text") NOT NULL,
    "accounts_invite_id" "uuid",
    "invited_by" "uuid",
    "expires_at" timestamp with time zone DEFAULT ("now"() + '14 days'::interval) NOT NULL,
    "accepted_at" timestamp with time zone,
    "accepted_user_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "workspace_invitations_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'revoked'::"text", 'expired'::"text"])))
);

ALTER TABLE ONLY "public"."workspace_invitations" FORCE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspace_invitations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workspace_memberships" (
    "workspace_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "public"."workspace_role" DEFAULT 'member'::"public"."workspace_role" NOT NULL,
    "status" "public"."membership_status" DEFAULT 'active'::"public"."membership_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."workspace_memberships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workspaces" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "training_mode" boolean DEFAULT false NOT NULL,
    "accounts_org_id" "uuid"
);


ALTER TABLE "public"."workspaces" OWNER TO "postgres";


COMMENT ON COLUMN "public"."workspaces"."training_mode" IS 'When true, this workspace is a practice space. UI shows a banner; tours are not forced.';



ALTER TABLE ONLY "public"."activity_log"
    ADD CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_runs"
    ADD CONSTRAINT "ai_runs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assistant_messages"
    ADD CONSTRAINT "assistant_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assistant_threads"
    ADD CONSTRAINT "assistant_threads_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."automation_events"
    ADD CONSTRAINT "automation_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."automation_rules"
    ADD CONSTRAINT "automation_rules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."automation_runs"
    ADD CONSTRAINT "automation_runs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_columns"
    ADD CONSTRAINT "board_columns_board_id_key_key" UNIQUE ("board_id", "key");



ALTER TABLE ONLY "public"."board_columns"
    ADD CONSTRAINT "board_columns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_favorites"
    ADD CONSTRAINT "board_favorites_pkey" PRIMARY KEY ("user_id", "board_id");



ALTER TABLE ONLY "public"."board_folders"
    ADD CONSTRAINT "board_folders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_groups"
    ADD CONSTRAINT "board_groups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_guests"
    ADD CONSTRAINT "board_guests_board_id_email_key" UNIQUE ("board_id", "email");



ALTER TABLE ONLY "public"."board_guests"
    ADD CONSTRAINT "board_guests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_guests"
    ADD CONSTRAINT "board_guests_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."board_items"
    ADD CONSTRAINT "board_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_memberships"
    ADD CONSTRAINT "board_memberships_pkey" PRIMARY KEY ("board_id", "user_id");



ALTER TABLE ONLY "public"."board_templates"
    ADD CONSTRAINT "board_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."board_views"
    ADD CONSTRAINT "board_views_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "boards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."broadcast_acknowledgements"
    ADD CONSTRAINT "broadcast_acknowledgements_pkey" PRIMARY KEY ("broadcast_id", "user_id");



ALTER TABLE ONLY "public"."broadcasts"
    ADD CONSTRAINT "broadcasts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."channel_memberships"
    ADD CONSTRAINT "channel_memberships_pkey" PRIMARY KEY ("channel_id", "user_id");



ALTER TABLE ONLY "public"."channel_messages"
    ADD CONSTRAINT "channel_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."column_restrictions"
    ADD CONSTRAINT "column_restrictions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dashboards"
    ADD CONSTRAINT "dashboards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."file_objects"
    ADD CONSTRAINT "file_objects_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."file_objects"
    ADD CONSTRAINT "file_objects_storage_path_key" UNIQUE ("storage_path");



ALTER TABLE ONLY "public"."form_submissions"
    ADD CONSTRAINT "form_submissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."help_event_counts"
    ADD CONSTRAINT "help_event_counts_pkey" PRIMARY KEY ("workspace_id", "day", "event_name", "subject_id");



ALTER TABLE ONLY "public"."import_jobs"
    ADD CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_connections"
    ADD CONSTRAINT "integration_connections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_signals"
    ADD CONSTRAINT "integration_signals_connection_id_signal_type_key" UNIQUE ("connection_id", "signal_type");



ALTER TABLE ONLY "public"."integration_signals"
    ADD CONSTRAINT "integration_signals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_attachments"
    ADD CONSTRAINT "item_attachments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_cells"
    ADD CONSTRAINT "item_cells_pkey" PRIMARY KEY ("item_id", "column_id");



ALTER TABLE ONLY "public"."item_comments"
    ADD CONSTRAINT "item_comments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_dependencies"
    ADD CONSTRAINT "item_dependencies_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."item_dependencies"
    ADD CONSTRAINT "item_dependencies_source_item_id_target_item_id_key" UNIQUE ("source_item_id", "target_item_id");



ALTER TABLE ONLY "public"."mail_account_secrets"
    ADD CONSTRAINT "mail_account_secrets_pkey" PRIMARY KEY ("account_id");



ALTER TABLE ONLY "public"."mail_accounts"
    ADD CONSTRAINT "mail_accounts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mail_accounts"
    ADD CONSTRAINT "mail_accounts_workspace_id_user_id_provider_email_key" UNIQUE ("workspace_id", "user_id", "provider", "email");



ALTER TABLE ONLY "public"."mail_idempotency"
    ADD CONSTRAINT "mail_idempotency_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mail_jobs"
    ADD CONSTRAINT "mail_jobs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mail_links"
    ADD CONSTRAINT "mail_links_mail_message_id_item_id_key" UNIQUE ("mail_message_id", "item_id");



ALTER TABLE ONLY "public"."mail_links"
    ADD CONSTRAINT "mail_links_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mail_messages"
    ADD CONSTRAINT "mail_messages_account_id_provider_message_id_key" UNIQUE ("account_id", "provider_message_id");



ALTER TABLE ONLY "public"."mail_messages"
    ADD CONSTRAINT "mail_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_integration_secrets"
    ADD CONSTRAINT "orbit_integration_secrets_integration_id_secret_name_key" UNIQUE ("integration_id", "secret_name");



ALTER TABLE ONLY "public"."orbit_integration_secrets"
    ADD CONSTRAINT "orbit_integration_secrets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_integrations"
    ADD CONSTRAINT "orbit_integrations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_integrations"
    ADD CONSTRAINT "orbit_integrations_workspace_id_key_key" UNIQUE ("workspace_id", "key");



ALTER TABLE ONLY "public"."orbit_rituals"
    ADD CONSTRAINT "orbit_rituals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_signal_cache"
    ADD CONSTRAINT "orbit_signal_cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_signal_cache"
    ADD CONSTRAINT "orbit_signal_cache_workspace_id_integration_key_signal_key_key" UNIQUE ("workspace_id", "integration_key", "signal_key");



ALTER TABLE ONLY "public"."orbit_tool_categories"
    ADD CONSTRAINT "orbit_tool_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_tool_categories"
    ADD CONSTRAINT "orbit_tool_categories_workspace_id_key_key" UNIQUE ("workspace_id", "key");



ALTER TABLE ONLY "public"."orbit_tools"
    ADD CONSTRAINT "orbit_tools_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orbit_tools"
    ADD CONSTRAINT "orbit_tools_workspace_id_key_key" UNIQUE ("workspace_id", "key");



ALTER TABLE ONLY "public"."orbit_webhook_events"
    ADD CONSTRAINT "orbit_webhook_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."public_forms"
    ADD CONSTRAINT "public_forms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."public_forms"
    ADD CONSTRAINT "public_forms_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."quicklink_galaxies"
    ADD CONSTRAINT "quicklink_galaxies_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."quicklinks"
    ADD CONSTRAINT "quicklinks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ritual_completions"
    ADD CONSTRAINT "ritual_completions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_templates"
    ADD CONSTRAINT "role_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_templates"
    ADD CONSTRAINT "role_templates_role_key" UNIQUE ("role");



ALTER TABLE ONLY "public"."station_sessions"
    ADD CONSTRAINT "station_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."station_widgets"
    ADD CONSTRAINT "station_widgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."time_entries"
    ADD CONSTRAINT "time_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."transactional_email_ledger"
    ADD CONSTRAINT "transactional_email_ledger_pkey" PRIMARY KEY ("idempotency_key");



ALTER TABLE ONLY "public"."user_dock_prefs"
    ADD CONSTRAINT "user_dock_prefs_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."user_help_state"
    ADD CONSTRAINT "user_help_state_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."user_notification_prefs"
    ADD CONSTRAINT "user_notification_prefs_pkey" PRIMARY KEY ("user_id", "workspace_id");



ALTER TABLE ONLY "public"."user_presence"
    ADD CONSTRAINT "user_presence_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."user_stations"
    ADD CONSTRAINT "user_stations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_stations"
    ADD CONSTRAINT "user_stations_user_id_workspace_id_key" UNIQUE ("user_id", "workspace_id");



ALTER TABLE ONLY "public"."webhook_logs"
    ADD CONSTRAINT "webhook_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."webhooks"
    ADD CONSTRAINT "webhooks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."work_docs"
    ADD CONSTRAINT "work_docs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."workspace_app_secrets"
    ADD CONSTRAINT "workspace_app_secrets_pkey" PRIMARY KEY ("workspace_id", "kind");



ALTER TABLE ONLY "public"."workspace_channels"
    ADD CONSTRAINT "workspace_channels_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."workspace_invitations"
    ADD CONSTRAINT "workspace_invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."workspace_memberships"
    ADD CONSTRAINT "workspace_memberships_pkey" PRIMARY KEY ("workspace_id", "user_id");



ALTER TABLE ONLY "public"."workspaces"
    ADD CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_activity_log_actor" ON "public"."activity_log" USING "btree" ("actor_id");



CREATE INDEX "idx_activity_log_created" ON "public"."activity_log" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_activity_log_entity" ON "public"."activity_log" USING "btree" ("entity_type", "entity_id");



CREATE INDEX "idx_activity_log_workspace" ON "public"."activity_log" USING "btree" ("workspace_id");



CREATE INDEX "idx_ai_runs_action" ON "public"."ai_runs" USING "btree" ("action");



CREATE INDEX "idx_ai_runs_created" ON "public"."ai_runs" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_ai_runs_entity" ON "public"."ai_runs" USING "btree" ("entity_type", "entity_id") WHERE ("entity_id" IS NOT NULL);



CREATE INDEX "idx_ai_runs_user" ON "public"."ai_runs" USING "btree" ("user_id");



CREATE INDEX "idx_ai_runs_workspace" ON "public"."ai_runs" USING "btree" ("workspace_id");



CREATE INDEX "idx_assistant_messages_thread" ON "public"."assistant_messages" USING "btree" ("thread_id", "created_at");



CREATE INDEX "idx_assistant_threads_user" ON "public"."assistant_threads" USING "btree" ("workspace_id", "user_id", "updated_at" DESC);



CREATE INDEX "idx_attachments_active" ON "public"."item_attachments" USING "btree" ("item_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_audit_logs_user" ON "public"."audit_logs" USING "btree" ("user_id", "created_at" DESC);



CREATE INDEX "idx_audit_logs_workspace" ON "public"."audit_logs" USING "btree" ("workspace_id", "created_at" DESC);



CREATE INDEX "idx_automation_events_run" ON "public"."automation_events" USING "btree" ("run_id");



CREATE INDEX "idx_automation_events_type" ON "public"."automation_events" USING "btree" ("event_type");



CREATE INDEX "idx_automation_rules_board" ON "public"."automation_rules" USING "btree" ("board_id");



CREATE INDEX "idx_automation_rules_enabled" ON "public"."automation_rules" USING "btree" ("workspace_id", "is_enabled") WHERE ("is_enabled" = true);



CREATE INDEX "idx_automation_rules_workspace" ON "public"."automation_rules" USING "btree" ("workspace_id");



CREATE INDEX "idx_automation_runs_recent" ON "public"."automation_runs" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_automation_runs_rule" ON "public"."automation_runs" USING "btree" ("rule_id");



CREATE INDEX "idx_automation_runs_status" ON "public"."automation_runs" USING "btree" ("status") WHERE ("status" = 'pending'::"public"."automation_status");



CREATE INDEX "idx_board_columns_board" ON "public"."board_columns" USING "btree" ("board_id");



CREATE INDEX "idx_board_columns_position" ON "public"."board_columns" USING "btree" ("board_id", "position");



CREATE INDEX "idx_board_favorites_workspace_user" ON "public"."board_favorites" USING "btree" ("workspace_id", "user_id");



CREATE INDEX "idx_board_folders_workspace_position" ON "public"."board_folders" USING "btree" ("workspace_id", "position");



CREATE INDEX "idx_board_groups_board" ON "public"."board_groups" USING "btree" ("board_id");



CREATE INDEX "idx_board_groups_position" ON "public"."board_groups" USING "btree" ("board_id", "position");



CREATE INDEX "idx_board_guests_board" ON "public"."board_guests" USING "btree" ("board_id");



CREATE INDEX "idx_board_guests_user" ON "public"."board_guests" USING "btree" ("user_id") WHERE (("user_id" IS NOT NULL) AND ("accepted_at" IS NOT NULL));



CREATE INDEX "idx_board_items_assignee" ON "public"."board_items" USING "btree" ("assignee_id");



CREATE INDEX "idx_board_items_board" ON "public"."board_items" USING "btree" ("board_id");



CREATE INDEX "idx_board_items_board_group" ON "public"."board_items" USING "btree" ("board_id", "group_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_board_items_due_active" ON "public"."board_items" USING "btree" ("due_date") WHERE (("deleted_at" IS NULL) AND ("due_date" IS NOT NULL));



CREATE INDEX "idx_board_items_due_date" ON "public"."board_items" USING "btree" ("due_date");



CREATE UNIQUE INDEX "idx_board_items_external_source" ON "public"."board_items" USING "btree" ("board_id", "external_source", "external_id") WHERE ("external_id" IS NOT NULL);



CREATE INDEX "idx_board_items_group" ON "public"."board_items" USING "btree" ("group_id");



CREATE INDEX "idx_board_items_parent" ON "public"."board_items" USING "btree" ("parent_id");



CREATE INDEX "idx_board_items_parent_position" ON "public"."board_items" USING "btree" ("parent_id", "position");



CREATE INDEX "idx_board_items_position" ON "public"."board_items" USING "btree" ("group_id", "position");



CREATE INDEX "idx_board_items_updated" ON "public"."board_items" USING "btree" ("updated_at" DESC);



CREATE INDEX "idx_board_templates_created_by" ON "public"."board_templates" USING "btree" ("created_by");



CREATE INDEX "idx_board_templates_workspace" ON "public"."board_templates" USING "btree" ("workspace_id");



CREATE INDEX "idx_board_views_board" ON "public"."board_views" USING "btree" ("board_id");



CREATE INDEX "idx_board_views_owner" ON "public"."board_views" USING "btree" ("owner_id");



CREATE INDEX "idx_board_views_shared" ON "public"."board_views" USING "btree" ("board_id", "visibility") WHERE ("visibility" = 'shared'::"public"."view_visibility");



CREATE INDEX "idx_boards_active" ON "public"."boards" USING "btree" ("workspace_id") WHERE ("deleted_at" IS NULL);



CREATE UNIQUE INDEX "idx_boards_external_source" ON "public"."boards" USING "btree" ("workspace_id", "external_source", "external_id") WHERE ("external_id" IS NOT NULL);



CREATE INDEX "idx_boards_folder_active" ON "public"."boards" USING "btree" ("workspace_id", "folder_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_boards_workspace" ON "public"."boards" USING "btree" ("workspace_id");



CREATE INDEX "idx_boards_workspace_position" ON "public"."boards" USING "btree" ("workspace_id", "position") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_broadcast_acks_user" ON "public"."broadcast_acknowledgements" USING "btree" ("user_id");



CREATE INDEX "idx_broadcasts_active" ON "public"."broadcasts" USING "btree" ("workspace_id", "status", "publish_at", "expires_at") WHERE ("status" = 'active'::"public"."broadcast_status");



CREATE INDEX "idx_broadcasts_status" ON "public"."broadcasts" USING "btree" ("workspace_id", "status");



CREATE INDEX "idx_broadcasts_workspace" ON "public"."broadcasts" USING "btree" ("workspace_id");



CREATE INDEX "idx_channel_memberships_channel" ON "public"."channel_memberships" USING "btree" ("channel_id");



CREATE INDEX "idx_channel_memberships_user" ON "public"."channel_memberships" USING "btree" ("user_id");



CREATE INDEX "idx_channel_messages_author" ON "public"."channel_messages" USING "btree" ("author_id");



CREATE INDEX "idx_channel_messages_channel" ON "public"."channel_messages" USING "btree" ("channel_id");



CREATE INDEX "idx_channel_messages_created" ON "public"."channel_messages" USING "btree" ("channel_id", "created_at" DESC);



CREATE INDEX "idx_channel_messages_thread" ON "public"."channel_messages" USING "btree" ("parent_message_id") WHERE ("parent_message_id" IS NOT NULL);



CREATE INDEX "idx_column_restrictions_column" ON "public"."column_restrictions" USING "btree" ("column_id");



CREATE UNIQUE INDEX "idx_column_restrictions_unique" ON "public"."column_restrictions" USING "btree" ("column_id", "role");



CREATE INDEX "idx_comments_active" ON "public"."item_comments" USING "btree" ("item_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_dashboard_widgets_dashboard" ON "public"."dashboard_widgets" USING "btree" ("dashboard_id");



CREATE INDEX "idx_dashboard_widgets_position" ON "public"."dashboard_widgets" USING "btree" ("dashboard_id", "position");



CREATE INDEX "idx_dashboards_default" ON "public"."dashboards" USING "btree" ("workspace_id", "is_default") WHERE ("is_default" = true);



CREATE INDEX "idx_dashboards_workspace" ON "public"."dashboards" USING "btree" ("workspace_id");



CREATE INDEX "idx_file_objects_owner" ON "public"."file_objects" USING "btree" ("owner_type", "owner_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_file_objects_workspace" ON "public"."file_objects" USING "btree" ("workspace_id", "created_at" DESC);



CREATE INDEX "idx_groups_active" ON "public"."board_groups" USING "btree" ("board_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_import_jobs_workspace" ON "public"."import_jobs" USING "btree" ("workspace_id", "created_at" DESC);



CREATE INDEX "idx_integration_connections_provider" ON "public"."integration_connections" USING "btree" ("provider");



CREATE INDEX "idx_integration_connections_workspace" ON "public"."integration_connections" USING "btree" ("workspace_id");



CREATE INDEX "idx_integration_signals_connection" ON "public"."integration_signals" USING "btree" ("connection_id");



CREATE INDEX "idx_integration_signals_type" ON "public"."integration_signals" USING "btree" ("signal_type");



CREATE INDEX "idx_item_attachments_item" ON "public"."item_attachments" USING "btree" ("item_id");



CREATE INDEX "idx_item_cells_column" ON "public"."item_cells" USING "btree" ("column_id");



CREATE INDEX "idx_item_cells_item" ON "public"."item_cells" USING "btree" ("item_id");



CREATE UNIQUE INDEX "idx_item_comments_external_source" ON "public"."item_comments" USING "btree" ("item_id", "external_source", "external_id") WHERE ("external_id" IS NOT NULL);



CREATE INDEX "idx_item_comments_item" ON "public"."item_comments" USING "btree" ("item_id");



CREATE INDEX "idx_item_comments_user" ON "public"."item_comments" USING "btree" ("user_id");



CREATE INDEX "idx_item_dependencies_source" ON "public"."item_dependencies" USING "btree" ("source_item_id");



CREATE INDEX "idx_item_dependencies_target" ON "public"."item_dependencies" USING "btree" ("target_item_id");



CREATE INDEX "idx_items_active" ON "public"."board_items" USING "btree" ("board_id") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_mail_accounts_subscription" ON "public"."mail_accounts" USING "btree" ("subscription_expires_at") WHERE (("subscription_id" IS NOT NULL) AND ("status" = 'connected'::"text"));



CREATE INDEX "idx_mail_accounts_user" ON "public"."mail_accounts" USING "btree" ("workspace_id", "user_id");



CREATE INDEX "idx_mail_jobs_due" ON "public"."mail_jobs" USING "btree" ("status", "run_after") WHERE ("status" = ANY (ARRAY['pending'::"text", 'failed'::"text"]));



CREATE INDEX "idx_mail_links_item" ON "public"."mail_links" USING "btree" ("item_id");



CREATE INDEX "idx_mail_messages_account" ON "public"."mail_messages" USING "btree" ("account_id", "received_at" DESC NULLS LAST);



CREATE INDEX "idx_notifications_unread" ON "public"."notifications" USING "btree" ("user_id", "read_at") WHERE ("read_at" IS NULL);



CREATE INDEX "idx_notifications_user" ON "public"."notifications" USING "btree" ("user_id");



CREATE INDEX "idx_notifications_workspace" ON "public"."notifications" USING "btree" ("workspace_id");



CREATE INDEX "idx_orbit_integration_secrets_name" ON "public"."orbit_integration_secrets" USING "btree" ("integration_id", "secret_name");



CREATE INDEX "idx_orbit_integrations_enabled" ON "public"."orbit_integrations" USING "btree" ("workspace_id", "is_enabled") WHERE ("is_enabled" = true);



CREATE INDEX "idx_orbit_integrations_workspace" ON "public"."orbit_integrations" USING "btree" ("workspace_id");



CREATE INDEX "idx_orbit_rituals_type" ON "public"."orbit_rituals" USING "btree" ("ritual_type");



CREATE INDEX "idx_orbit_rituals_workspace" ON "public"."orbit_rituals" USING "btree" ("workspace_id");



CREATE INDEX "idx_orbit_signal_cache_expires" ON "public"."orbit_signal_cache" USING "btree" ("expires_at");



CREATE INDEX "idx_orbit_signal_cache_integration" ON "public"."orbit_signal_cache" USING "btree" ("workspace_id", "integration_key");



CREATE INDEX "idx_orbit_signal_cache_signal" ON "public"."orbit_signal_cache" USING "btree" ("workspace_id", "signal_key");



CREATE INDEX "idx_orbit_signal_cache_workspace" ON "public"."orbit_signal_cache" USING "btree" ("workspace_id");



CREATE INDEX "idx_orbit_tools_category" ON "public"."orbit_tools" USING "btree" ("workspace_id", "category");



CREATE INDEX "idx_orbit_tools_signal_key" ON "public"."orbit_tools" USING "btree" ("signal_key") WHERE ("signal_key" IS NOT NULL);



CREATE INDEX "idx_orbit_tools_workspace" ON "public"."orbit_tools" USING "btree" ("workspace_id");



CREATE INDEX "idx_orbit_webhook_events_integration" ON "public"."orbit_webhook_events" USING "btree" ("integration_key");



CREATE INDEX "idx_orbit_webhook_events_received" ON "public"."orbit_webhook_events" USING "btree" ("received_at" DESC);



CREATE INDEX "idx_orbit_webhook_events_status" ON "public"."orbit_webhook_events" USING "btree" ("status");



CREATE INDEX "idx_orbit_webhook_events_workspace" ON "public"."orbit_webhook_events" USING "btree" ("workspace_id");



CREATE INDEX "idx_profiles_super_admin" ON "public"."profiles" USING "btree" ("is_super_admin") WHERE ("is_super_admin" = true);



CREATE INDEX "idx_public_forms_board" ON "public"."public_forms" USING "btree" ("board_id");



CREATE INDEX "idx_public_forms_slug" ON "public"."public_forms" USING "btree" ("slug");



CREATE INDEX "idx_quicklink_galaxies_user" ON "public"."quicklink_galaxies" USING "btree" ("user_id") WHERE ("user_id" IS NOT NULL);



CREATE INDEX "idx_quicklink_galaxies_visibility" ON "public"."quicklink_galaxies" USING "btree" ("visibility");



CREATE INDEX "idx_quicklink_galaxies_workspace" ON "public"."quicklink_galaxies" USING "btree" ("workspace_id") WHERE ("workspace_id" IS NOT NULL);



CREATE INDEX "idx_quicklinks_galaxy" ON "public"."quicklinks" USING "btree" ("galaxy_id");



CREATE INDEX "idx_quicklinks_pinned" ON "public"."quicklinks" USING "btree" ("galaxy_id") WHERE ("is_pinned" = true);



CREATE INDEX "idx_ritual_completions_date" ON "public"."ritual_completions" USING "btree" ("created_at" DESC);



CREATE INDEX "idx_ritual_completions_ritual" ON "public"."ritual_completions" USING "btree" ("ritual_id");



CREATE INDEX "idx_ritual_completions_user" ON "public"."ritual_completions" USING "btree" ("user_id");



CREATE INDEX "idx_station_sessions_active" ON "public"."station_sessions" USING "btree" ("user_id", "ended_at") WHERE ("ended_at" IS NULL);



CREATE INDEX "idx_station_sessions_station" ON "public"."station_sessions" USING "btree" ("station_id");



CREATE INDEX "idx_station_sessions_user" ON "public"."station_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_station_widgets_station" ON "public"."station_widgets" USING "btree" ("station_id");



CREATE INDEX "idx_station_widgets_zone" ON "public"."station_widgets" USING "btree" ("station_id", "zone");



CREATE INDEX "idx_time_entries_item" ON "public"."time_entries" USING "btree" ("item_id");



CREATE INDEX "idx_time_entries_running" ON "public"."time_entries" USING "btree" ("user_id", "is_running") WHERE ("is_running" = true);



CREATE INDEX "idx_time_entries_user" ON "public"."time_entries" USING "btree" ("user_id");



CREATE INDEX "idx_tx_email_ledger_workspace" ON "public"."transactional_email_ledger" USING "btree" ("workspace_id", "created_at" DESC);



CREATE INDEX "idx_user_dock_prefs_user" ON "public"."user_dock_prefs" USING "btree" ("user_id");



CREATE INDEX "idx_user_presence_board" ON "public"."user_presence" USING "btree" ("current_board_id") WHERE ("current_board_id" IS NOT NULL);



CREATE INDEX "idx_user_presence_last_seen" ON "public"."user_presence" USING "btree" ("last_seen_at");



CREATE INDEX "idx_user_presence_workspace" ON "public"."user_presence" USING "btree" ("workspace_id");



CREATE INDEX "idx_user_stations_role" ON "public"."user_stations" USING "btree" ("role_template");



CREATE INDEX "idx_user_stations_user" ON "public"."user_stations" USING "btree" ("user_id");



CREATE INDEX "idx_user_stations_workspace" ON "public"."user_stations" USING "btree" ("workspace_id");



CREATE INDEX "idx_webhook_logs_webhook" ON "public"."webhook_logs" USING "btree" ("webhook_id");



CREATE INDEX "idx_webhooks_workspace" ON "public"."webhooks" USING "btree" ("workspace_id");



CREATE INDEX "idx_work_docs_workspace" ON "public"."work_docs" USING "btree" ("workspace_id", "updated_at" DESC);



CREATE INDEX "idx_workspace_app_secrets_workspace" ON "public"."workspace_app_secrets" USING "btree" ("workspace_id");



CREATE INDEX "idx_workspace_channels_board" ON "public"."workspace_channels" USING "btree" ("board_id") WHERE ("board_id" IS NOT NULL);



CREATE INDEX "idx_workspace_channels_item" ON "public"."workspace_channels" USING "btree" ("item_id") WHERE ("item_id" IS NOT NULL);



CREATE INDEX "idx_workspace_channels_type" ON "public"."workspace_channels" USING "btree" ("workspace_id", "type");



CREATE INDEX "idx_workspace_channels_workspace" ON "public"."workspace_channels" USING "btree" ("workspace_id");



CREATE INDEX "idx_workspace_invitations_workspace" ON "public"."workspace_invitations" USING "btree" ("workspace_id", "status");



CREATE INDEX "idx_workspace_memberships_user" ON "public"."workspace_memberships" USING "btree" ("user_id");



CREATE INDEX "idx_workspace_memberships_workspace" ON "public"."workspace_memberships" USING "btree" ("workspace_id");



CREATE INDEX "idx_workspaces_accounts_org_id" ON "public"."workspaces" USING "btree" ("accounts_org_id") WHERE ("accounts_org_id" IS NOT NULL);



CREATE UNIQUE INDEX "workspace_invitations_pending_email" ON "public"."workspace_invitations" USING "btree" ("workspace_id", "lower"("email")) WHERE ("status" = 'pending'::"text");



CREATE UNIQUE INDEX "workspace_invitations_token_key" ON "public"."workspace_invitations" USING "btree" ("token");



CREATE OR REPLACE TRIGGER "auto_create_board_channel" AFTER INSERT ON "public"."boards" FOR EACH ROW EXECUTE FUNCTION "public"."create_board_channel"();



CREATE OR REPLACE TRIGGER "check_board_items_parent" BEFORE INSERT OR UPDATE OF "parent_id" ON "public"."board_items" FOR EACH ROW EXECUTE FUNCTION "public"."check_parent_not_circular"();



CREATE OR REPLACE TRIGGER "check_item_dependencies_self" BEFORE INSERT OR UPDATE ON "public"."item_dependencies" FOR EACH ROW EXECUTE FUNCTION "public"."check_dependency_not_self"();



CREATE OR REPLACE TRIGGER "guard_profiles_super_admin" BEFORE INSERT OR UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."guard_profiles_super_admin"();



CREATE OR REPLACE TRIGGER "increment_board_items_version" BEFORE UPDATE ON "public"."board_items" FOR EACH ROW EXECUTE FUNCTION "public"."increment_item_version"();



CREATE OR REPLACE TRIGGER "increment_item_cells_version" BEFORE UPDATE ON "public"."item_cells" FOR EACH ROW EXECUTE FUNCTION "public"."increment_cell_version"();



CREATE OR REPLACE TRIGGER "on_board_created" AFTER INSERT ON "public"."boards" FOR EACH ROW EXECUTE FUNCTION "public"."create_default_board_groups"();



CREATE OR REPLACE TRIGGER "on_board_created_columns" AFTER INSERT ON "public"."boards" FOR EACH ROW EXECUTE FUNCTION "public"."create_default_board_columns"();



CREATE OR REPLACE TRIGGER "on_form_submission" AFTER INSERT ON "public"."form_submissions" FOR EACH ROW EXECUTE FUNCTION "public"."increment_form_submission_count"();



CREATE OR REPLACE TRIGGER "on_workspace_created" AFTER INSERT ON "public"."workspaces" FOR EACH ROW EXECUTE FUNCTION "public"."add_workspace_owner"();



CREATE OR REPLACE TRIGGER "seed_workspace_tools_on_create" AFTER INSERT ON "public"."workspaces" FOR EACH ROW EXECUTE FUNCTION "public"."auto_seed_workspace_tools"();



CREATE OR REPLACE TRIGGER "set_signal_expires_at" BEFORE INSERT OR UPDATE ON "public"."orbit_signal_cache" FOR EACH ROW EXECUTE FUNCTION "public"."compute_signal_expires_at"();



CREATE OR REPLACE TRIGGER "update_automation_rules_updated_at" BEFORE UPDATE ON "public"."automation_rules" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_board_items_updated_at" BEFORE UPDATE ON "public"."board_items" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_board_templates_updated_at" BEFORE UPDATE ON "public"."board_templates" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_board_views_updated_at" BEFORE UPDATE ON "public"."board_views" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_broadcasts_updated_at" BEFORE UPDATE ON "public"."broadcasts" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_channel_messages_updated_at" BEFORE UPDATE ON "public"."channel_messages" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_dashboards_updated_at" BEFORE UPDATE ON "public"."dashboards" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_integration_connections_updated_at" BEFORE UPDATE ON "public"."integration_connections" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_item_cells_updated_at" BEFORE UPDATE ON "public"."item_cells" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_orbit_integration_secrets_updated_at" BEFORE UPDATE ON "public"."orbit_integration_secrets" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_orbit_integrations_updated_at" BEFORE UPDATE ON "public"."orbit_integrations" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_orbit_rituals_updated_at" BEFORE UPDATE ON "public"."orbit_rituals" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_orbit_tool_categories_updated_at" BEFORE UPDATE ON "public"."orbit_tool_categories" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_orbit_tools_updated_at" BEFORE UPDATE ON "public"."orbit_tools" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_public_forms_updated_at" BEFORE UPDATE ON "public"."public_forms" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_quicklink_galaxies_updated_at" BEFORE UPDATE ON "public"."quicklink_galaxies" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_quicklinks_updated_at" BEFORE UPDATE ON "public"."quicklinks" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_role_templates_updated_at" BEFORE UPDATE ON "public"."role_templates" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_station_widgets_updated_at" BEFORE UPDATE ON "public"."station_widgets" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_time_entries_updated_at" BEFORE UPDATE ON "public"."time_entries" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_user_dock_prefs_updated_at" BEFORE UPDATE ON "public"."user_dock_prefs" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_user_help_state_updated_at" BEFORE UPDATE ON "public"."user_help_state" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_user_stations_updated_at" BEFORE UPDATE ON "public"."user_stations" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_webhooks_updated_at" BEFORE UPDATE ON "public"."webhooks" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "update_workspace_channels_updated_at" BEFORE UPDATE ON "public"."workspace_channels" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



ALTER TABLE ONLY "public"."activity_log"
    ADD CONSTRAINT "activity_log_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."activity_log"
    ADD CONSTRAINT "activity_log_profile_fkey" FOREIGN KEY ("actor_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."activity_log"
    ADD CONSTRAINT "activity_log_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ai_runs"
    ADD CONSTRAINT "ai_runs_confirmed_by_fkey" FOREIGN KEY ("confirmed_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ai_runs"
    ADD CONSTRAINT "ai_runs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ai_runs"
    ADD CONSTRAINT "ai_runs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assistant_messages"
    ADD CONSTRAINT "assistant_messages_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "public"."assistant_threads"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assistant_threads"
    ADD CONSTRAINT "assistant_threads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assistant_threads"
    ADD CONSTRAINT "assistant_threads_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."automation_events"
    ADD CONSTRAINT "automation_events_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "public"."automation_runs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."automation_rules"
    ADD CONSTRAINT "automation_rules_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."automation_rules"
    ADD CONSTRAINT "automation_rules_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."automation_rules"
    ADD CONSTRAINT "automation_rules_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."automation_runs"
    ADD CONSTRAINT "automation_runs_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."automation_runs"
    ADD CONSTRAINT "automation_runs_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."automation_rules"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_columns"
    ADD CONSTRAINT "board_columns_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_favorites"
    ADD CONSTRAINT "board_favorites_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_favorites"
    ADD CONSTRAINT "board_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_favorites"
    ADD CONSTRAINT "board_favorites_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_folders"
    ADD CONSTRAINT "board_folders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."board_folders"
    ADD CONSTRAINT "board_folders_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_groups"
    ADD CONSTRAINT "board_groups_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_guests"
    ADD CONSTRAINT "board_guests_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_guests"
    ADD CONSTRAINT "board_guests_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."board_guests"
    ADD CONSTRAINT "board_guests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."board_items"
    ADD CONSTRAINT "board_items_assignee_id_fkey" FOREIGN KEY ("assignee_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."board_items"
    ADD CONSTRAINT "board_items_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_items"
    ADD CONSTRAINT "board_items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."board_items"
    ADD CONSTRAINT "board_items_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."board_groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_items"
    ADD CONSTRAINT "board_items_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_memberships"
    ADD CONSTRAINT "board_memberships_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_memberships"
    ADD CONSTRAINT "board_memberships_profile_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_memberships"
    ADD CONSTRAINT "board_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_templates"
    ADD CONSTRAINT "board_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."board_templates"
    ADD CONSTRAINT "board_templates_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_views"
    ADD CONSTRAINT "board_views_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."board_views"
    ADD CONSTRAINT "board_views_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "boards_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "boards_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "public"."board_folders"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."boards"
    ADD CONSTRAINT "boards_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."broadcast_acknowledgements"
    ADD CONSTRAINT "broadcast_acknowledgements_broadcast_id_fkey" FOREIGN KEY ("broadcast_id") REFERENCES "public"."broadcasts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."broadcast_acknowledgements"
    ADD CONSTRAINT "broadcast_acknowledgements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."broadcasts"
    ADD CONSTRAINT "broadcasts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."broadcasts"
    ADD CONSTRAINT "broadcasts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."channel_memberships"
    ADD CONSTRAINT "channel_memberships_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "public"."workspace_channels"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."channel_memberships"
    ADD CONSTRAINT "channel_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."channel_messages"
    ADD CONSTRAINT "channel_messages_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."channel_messages"
    ADD CONSTRAINT "channel_messages_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "public"."workspace_channels"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."channel_messages"
    ADD CONSTRAINT "channel_messages_parent_message_id_fkey" FOREIGN KEY ("parent_message_id") REFERENCES "public"."channel_messages"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."channel_messages"
    ADD CONSTRAINT "channel_messages_profile_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."column_restrictions"
    ADD CONSTRAINT "column_restrictions_column_id_fkey" FOREIGN KEY ("column_id") REFERENCES "public"."board_columns"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."dashboard_widgets"
    ADD CONSTRAINT "dashboard_widgets_dashboard_id_fkey" FOREIGN KEY ("dashboard_id") REFERENCES "public"."dashboards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."dashboards"
    ADD CONSTRAINT "dashboards_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."dashboards"
    ADD CONSTRAINT "dashboards_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."file_objects"
    ADD CONSTRAINT "file_objects_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."file_objects"
    ADD CONSTRAINT "file_objects_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."form_submissions"
    ADD CONSTRAINT "form_submissions_form_id_fkey" FOREIGN KEY ("form_id") REFERENCES "public"."public_forms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."form_submissions"
    ADD CONSTRAINT "form_submissions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."help_event_counts"
    ADD CONSTRAINT "help_event_counts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."import_jobs"
    ADD CONSTRAINT "import_jobs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."import_jobs"
    ADD CONSTRAINT "import_jobs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."integration_connections"
    ADD CONSTRAINT "integration_connections_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."integration_connections"
    ADD CONSTRAINT "integration_connections_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."integration_signals"
    ADD CONSTRAINT "integration_signals_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "public"."integration_connections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_attachments"
    ADD CONSTRAINT "item_attachments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_attachments"
    ADD CONSTRAINT "item_attachments_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_cells"
    ADD CONSTRAINT "item_cells_column_id_fkey" FOREIGN KEY ("column_id") REFERENCES "public"."board_columns"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_cells"
    ADD CONSTRAINT "item_cells_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_cells"
    ADD CONSTRAINT "item_cells_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_comments"
    ADD CONSTRAINT "item_comments_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_comments"
    ADD CONSTRAINT "item_comments_profile_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_comments"
    ADD CONSTRAINT "item_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_dependencies"
    ADD CONSTRAINT "item_dependencies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."item_dependencies"
    ADD CONSTRAINT "item_dependencies_source_item_id_fkey" FOREIGN KEY ("source_item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."item_dependencies"
    ADD CONSTRAINT "item_dependencies_target_item_id_fkey" FOREIGN KEY ("target_item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_account_secrets"
    ADD CONSTRAINT "mail_account_secrets_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "public"."mail_accounts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_accounts"
    ADD CONSTRAINT "mail_accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_accounts"
    ADD CONSTRAINT "mail_accounts_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_idempotency"
    ADD CONSTRAINT "mail_idempotency_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_jobs"
    ADD CONSTRAINT "mail_jobs_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "public"."mail_accounts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_jobs"
    ADD CONSTRAINT "mail_jobs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_links"
    ADD CONSTRAINT "mail_links_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_links"
    ADD CONSTRAINT "mail_links_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_links"
    ADD CONSTRAINT "mail_links_mail_message_id_fkey" FOREIGN KEY ("mail_message_id") REFERENCES "public"."mail_messages"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_links"
    ADD CONSTRAINT "mail_links_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_messages"
    ADD CONSTRAINT "mail_messages_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "public"."mail_accounts"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mail_messages"
    ADD CONSTRAINT "mail_messages_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_integration_secrets"
    ADD CONSTRAINT "orbit_integration_secrets_integration_id_fkey" FOREIGN KEY ("integration_id") REFERENCES "public"."orbit_integrations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_integrations"
    ADD CONSTRAINT "orbit_integrations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orbit_integrations"
    ADD CONSTRAINT "orbit_integrations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_rituals"
    ADD CONSTRAINT "orbit_rituals_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orbit_rituals"
    ADD CONSTRAINT "orbit_rituals_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_signal_cache"
    ADD CONSTRAINT "orbit_signal_cache_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_tool_categories"
    ADD CONSTRAINT "orbit_tool_categories_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_tools"
    ADD CONSTRAINT "orbit_tools_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."orbit_tools"
    ADD CONSTRAINT "orbit_tools_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orbit_webhook_events"
    ADD CONSTRAINT "orbit_webhook_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."public_forms"
    ADD CONSTRAINT "public_forms_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."public_forms"
    ADD CONSTRAINT "public_forms_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."public_forms"
    ADD CONSTRAINT "public_forms_default_assignee_id_fkey" FOREIGN KEY ("default_assignee_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."public_forms"
    ADD CONSTRAINT "public_forms_target_group_id_fkey" FOREIGN KEY ("target_group_id") REFERENCES "public"."board_groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."quicklink_galaxies"
    ADD CONSTRAINT "quicklink_galaxies_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."quicklink_galaxies"
    ADD CONSTRAINT "quicklink_galaxies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."quicklink_galaxies"
    ADD CONSTRAINT "quicklink_galaxies_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."quicklinks"
    ADD CONSTRAINT "quicklinks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."quicklinks"
    ADD CONSTRAINT "quicklinks_galaxy_id_fkey" FOREIGN KEY ("galaxy_id") REFERENCES "public"."quicklink_galaxies"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ritual_completions"
    ADD CONSTRAINT "ritual_completions_ritual_id_fkey" FOREIGN KEY ("ritual_id") REFERENCES "public"."orbit_rituals"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ritual_completions"
    ADD CONSTRAINT "ritual_completions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."station_sessions"
    ADD CONSTRAINT "station_sessions_station_id_fkey" FOREIGN KEY ("station_id") REFERENCES "public"."user_stations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."station_sessions"
    ADD CONSTRAINT "station_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."station_widgets"
    ADD CONSTRAINT "station_widgets_station_id_fkey" FOREIGN KEY ("station_id") REFERENCES "public"."user_stations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."time_entries"
    ADD CONSTRAINT "time_entries_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."time_entries"
    ADD CONSTRAINT "time_entries_profile_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."time_entries"
    ADD CONSTRAINT "time_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."transactional_email_ledger"
    ADD CONSTRAINT "transactional_email_ledger_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."transactional_email_ledger"
    ADD CONSTRAINT "transactional_email_ledger_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_dock_prefs"
    ADD CONSTRAINT "user_dock_prefs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_help_state"
    ADD CONSTRAINT "user_help_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_notification_prefs"
    ADD CONSTRAINT "user_notification_prefs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_notification_prefs"
    ADD CONSTRAINT "user_notification_prefs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_presence"
    ADD CONSTRAINT "user_presence_current_board_id_fkey" FOREIGN KEY ("current_board_id") REFERENCES "public"."boards"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_presence"
    ADD CONSTRAINT "user_presence_current_item_id_fkey" FOREIGN KEY ("current_item_id") REFERENCES "public"."board_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_presence"
    ADD CONSTRAINT "user_presence_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_presence"
    ADD CONSTRAINT "user_presence_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_stations"
    ADD CONSTRAINT "user_stations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_stations"
    ADD CONSTRAINT "user_stations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."webhook_logs"
    ADD CONSTRAINT "webhook_logs_webhook_id_fkey" FOREIGN KEY ("webhook_id") REFERENCES "public"."webhooks"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."webhooks"
    ADD CONSTRAINT "webhooks_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."webhooks"
    ADD CONSTRAINT "webhooks_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."work_docs"
    ADD CONSTRAINT "work_docs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."work_docs"
    ADD CONSTRAINT "work_docs_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."work_docs"
    ADD CONSTRAINT "work_docs_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_app_secrets"
    ADD CONSTRAINT "workspace_app_secrets_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_app_secrets"
    ADD CONSTRAINT "workspace_app_secrets_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_channels"
    ADD CONSTRAINT "workspace_channels_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_channels"
    ADD CONSTRAINT "workspace_channels_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."workspace_channels"
    ADD CONSTRAINT "workspace_channels_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "public"."board_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_channels"
    ADD CONSTRAINT "workspace_channels_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_invitations"
    ADD CONSTRAINT "workspace_invitations_accepted_user_id_fkey" FOREIGN KEY ("accepted_user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."workspace_invitations"
    ADD CONSTRAINT "workspace_invitations_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."workspace_invitations"
    ADD CONSTRAINT "workspace_invitations_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_memberships"
    ADD CONSTRAINT "workspace_memberships_profile_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_memberships"
    ADD CONSTRAINT "workspace_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspace_memberships"
    ADD CONSTRAINT "workspace_memberships_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."workspaces"
    ADD CONSTRAINT "workspaces_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



CREATE POLICY "Admins can create dashboards" ON "public"."dashboards" FOR INSERT WITH CHECK (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) AND ("created_by" = "auth"."uid"())));



CREATE POLICY "Admins can create rules" ON "public"."automation_rules" FOR INSERT WITH CHECK (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) AND ("created_by" = "auth"."uid"())));



CREATE POLICY "Admins can create templates" ON "public"."board_templates" FOR INSERT WITH CHECK (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) AND ("created_by" = "auth"."uid"())));



CREATE POLICY "Admins can delete dashboards" ON "public"."dashboards" FOR DELETE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Admins can delete rules" ON "public"."automation_rules" FOR DELETE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Admins can delete templates" ON "public"."board_templates" FOR DELETE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Admins can insert import jobs" ON "public"."import_jobs" FOR INSERT TO "authenticated" WITH CHECK ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Admins can manage column restrictions" ON "public"."column_restrictions" USING ((EXISTS ( SELECT 1
   FROM ("public"."board_columns" "bc"
     JOIN "public"."boards" "b" ON (("b"."id" = "bc"."board_id")))
  WHERE (("bc"."id" = "column_restrictions"."column_id") AND "public"."can_manage_workspace"("b"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Admins can manage widgets" ON "public"."dashboard_widgets" USING ((EXISTS ( SELECT 1
   FROM "public"."dashboards" "d"
  WHERE (("d"."id" = "dashboard_widgets"."dashboard_id") AND "public"."can_manage_workspace"("d"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Admins can update dashboards" ON "public"."dashboards" FOR UPDATE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"())) WITH CHECK ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Admins can update import jobs" ON "public"."import_jobs" FOR UPDATE TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Admins can update rules" ON "public"."automation_rules" FOR UPDATE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"())) WITH CHECK ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Admins can update templates" ON "public"."board_templates" FOR UPDATE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"())) WITH CHECK ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Anyone can view role templates" ON "public"."role_templates" FOR SELECT USING (true);



CREATE POLICY "Authenticated users can create workspaces" ON "public"."workspaces" FOR INSERT WITH CHECK (("auth"."uid"() = "created_by"));



CREATE POLICY "Authorized users can delete folders" ON "public"."board_folders" FOR DELETE TO "authenticated" USING (("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) OR ("created_by" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Authorized users can update boards" ON "public"."boards" FOR UPDATE USING (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) OR ("created_by" = "auth"."uid"()))) WITH CHECK (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) OR ("created_by" = "auth"."uid"())));



CREATE POLICY "Authorized users can update folders" ON "public"."board_folders" FOR UPDATE TO "authenticated" USING (("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) OR ("created_by" = ( SELECT "auth"."uid"() AS "uid")))) WITH CHECK (("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) OR ("created_by" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Authors can delete own messages" ON "public"."channel_messages" FOR DELETE USING (("author_id" = "auth"."uid"()));



CREATE POLICY "Authors can update own messages" ON "public"."channel_messages" FOR UPDATE USING (("author_id" = "auth"."uid"())) WITH CHECK (("author_id" = "auth"."uid"()));



CREATE POLICY "Board editors can create forms" ON "public"."public_forms" FOR INSERT TO "authenticated" WITH CHECK ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) AND (EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "public_forms"."board_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid")))))));



CREATE POLICY "Board editors can delete forms" ON "public"."public_forms" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "public_forms"."board_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Board editors can update forms" ON "public"."public_forms" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "public_forms"."board_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid")))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "public_forms"."board_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Board editors can view forms" ON "public"."public_forms" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "public_forms"."board_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Board guests can view workspace" ON "public"."workspaces" FOR SELECT TO "authenticated" USING ("public"."is_workspace_guest"("id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Channel admins can delete channels" ON "public"."workspace_channels" FOR DELETE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Channel admins can manage memberships" ON "public"."channel_memberships" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."workspace_channels" "wc"
  WHERE (("wc"."id" = "channel_memberships"."channel_id") AND ("public"."can_manage_workspace"("wc"."workspace_id", "auth"."uid"()) OR (EXISTS ( SELECT 1
           FROM "public"."channel_memberships" "cm"
          WHERE (("cm"."channel_id" = "cm"."channel_id") AND ("cm"."user_id" = "auth"."uid"()) AND ("cm"."role" = ANY (ARRAY['owner'::"text", 'admin'::"text"]))))))))));



CREATE POLICY "Channel admins can update channels" ON "public"."workspace_channels" FOR UPDATE USING (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."channel_memberships"
  WHERE (("channel_memberships"."channel_id" = "workspace_channels"."id") AND ("channel_memberships"."user_id" = "auth"."uid"()) AND ("channel_memberships"."role" = ANY (ARRAY['owner'::"text", 'admin'::"text"])))))));



CREATE POLICY "Channel members can send messages" ON "public"."channel_messages" FOR INSERT WITH CHECK (("public"."can_access_channel"("channel_id", "auth"."uid"()) AND ("author_id" = "auth"."uid"())));



CREATE POLICY "Channel members can view messages" ON "public"."channel_messages" FOR SELECT USING ("public"."can_access_channel"("channel_id", "auth"."uid"()));



CREATE POLICY "Create board columns" ON "public"."board_columns" FOR INSERT WITH CHECK ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()));



CREATE POLICY "Create board groups" ON "public"."board_groups" FOR INSERT WITH CHECK ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()));



CREATE POLICY "Create board items" ON "public"."board_items" FOR INSERT WITH CHECK (("public"."can_edit_board_items"("board_id", "auth"."uid"()) AND ("auth"."uid"() = "created_by")));



CREATE POLICY "Create item attachments" ON "public"."item_attachments" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."board_items" "bi"
  WHERE (("bi"."id" = "item_attachments"."item_id") AND "public"."can_edit_board_items"("bi"."board_id", "auth"."uid"())))) AND ("auth"."uid"() = "created_by")));



CREATE POLICY "Create item cells" ON "public"."item_cells" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."board_items" "bi"
  WHERE (("bi"."id" = "item_cells"."item_id") AND "public"."can_edit_board_items"("bi"."board_id", "auth"."uid"())))) AND ("auth"."uid"() = "updated_by")));



CREATE POLICY "Create item comments" ON "public"."item_comments" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."board_items" "bi"
  WHERE (("bi"."id" = "item_comments"."item_id") AND "public"."can_edit_board_items"("bi"."board_id", "auth"."uid"())))) AND ("auth"."uid"() = "user_id")));



CREATE POLICY "Creators can view their workspaces" ON "public"."workspaces" FOR SELECT USING (("created_by" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Delete attachments" ON "public"."item_attachments" FOR DELETE USING ((("auth"."uid"() = "created_by") OR "public"."can_manage_workspace"("public"."get_workspace_from_item"("item_id"), "auth"."uid"())));



CREATE POLICY "Delete board columns" ON "public"."board_columns" FOR DELETE USING ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()));



CREATE POLICY "Delete board groups" ON "public"."board_groups" FOR DELETE USING ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()));



CREATE POLICY "Delete board items" ON "public"."board_items" FOR DELETE USING ("public"."can_edit_board_items"("board_id", "auth"."uid"()));



CREATE POLICY "Delete comments" ON "public"."item_comments" FOR DELETE USING ((("auth"."uid"() = "user_id") OR "public"."can_manage_workspace"("public"."get_workspace_from_item"("item_id"), "auth"."uid"())));



CREATE POLICY "Delete item cells" ON "public"."item_cells" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."board_items" "bi"
  WHERE (("bi"."id" = "item_cells"."item_id") AND "public"."can_edit_board_items"("bi"."board_id", "auth"."uid"())))));



CREATE POLICY "Delete own notifications" ON "public"."notifications" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Form managers can view submissions" ON "public"."form_submissions" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."public_forms" "f"
     JOIN "public"."boards" "b" ON (("b"."id" = "f"."board_id")))
  WHERE (("f"."id" = "form_submissions"."form_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Insert activity logs" ON "public"."activity_log" FOR INSERT WITH CHECK (false);



CREATE POLICY "Insert notifications" ON "public"."notifications" FOR INSERT WITH CHECK (false);



CREATE POLICY "Manage board memberships" ON "public"."board_memberships" USING (("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."boards"
  WHERE (("boards"."id" = "board_memberships"."board_id") AND ("boards"."created_by" = "auth"."uid"()))))));



CREATE POLICY "Managers can delete board guests" ON "public"."board_guests" FOR DELETE TO "authenticated" USING (("public"."can_manage_workspace"(( SELECT "boards"."workspace_id"
   FROM "public"."boards"
  WHERE ("boards"."id" = "board_guests"."board_id")), ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "board_guests"."board_id") AND ("b"."created_by" = ( SELECT "auth"."uid"() AS "uid")))))));



CREATE POLICY "Managers can invite board guests" ON "public"."board_guests" FOR INSERT TO "authenticated" WITH CHECK (("public"."can_manage_workspace"(( SELECT "boards"."workspace_id"
   FROM "public"."boards"
  WHERE ("boards"."id" = "board_guests"."board_id")), ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "board_guests"."board_id") AND ("b"."created_by" = ( SELECT "auth"."uid"() AS "uid")))))));



CREATE POLICY "Managers can read board guests" ON "public"."board_guests" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Managers can update board guests" ON "public"."board_guests" FOR UPDATE TO "authenticated" USING (("public"."can_manage_workspace"(( SELECT "boards"."workspace_id"
   FROM "public"."boards"
  WHERE ("boards"."id" = "board_guests"."board_id")), ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "board_guests"."board_id") AND ("b"."created_by" = ( SELECT "auth"."uid"() AS "uid"))))) OR (("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("accepted_at" IS NULL)))) WITH CHECK (("public"."can_manage_workspace"(( SELECT "boards"."workspace_id"
   FROM "public"."boards"
  WHERE ("boards"."id" = "board_guests"."board_id")), ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "board_guests"."board_id") AND ("b"."created_by" = ( SELECT "auth"."uid"() AS "uid"))))) OR ("user_id" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Members and board guests can read docs" ON "public"."work_docs" FOR SELECT TO "authenticated" USING (("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) OR "public"."is_workspace_guest"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Members can delete docs" ON "public"."work_docs" FOR DELETE TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members can delete workspace files" ON "public"."file_objects" FOR DELETE TO "authenticated" USING (("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) AND ("created_by" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Members can insert workspace files" ON "public"."file_objects" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) AND ("created_by" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Members can update docs" ON "public"."work_docs" FOR UPDATE TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members can update workspace files" ON "public"."file_objects" FOR UPDATE TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members can view channel memberships" ON "public"."channel_memberships" FOR SELECT USING ("public"."is_channel_member"("channel_id", "auth"."uid"()));



CREATE POLICY "Members can view import jobs" ON "public"."import_jobs" FOR SELECT TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members can view visible boards" ON "public"."boards" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members can view workspace files" ON "public"."file_objects" FOR SELECT TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members can write docs" ON "public"."work_docs" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members delete own favorites" ON "public"."board_favorites" FOR DELETE TO "authenticated" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members delete own mail links" ON "public"."mail_links" FOR DELETE TO "authenticated" USING ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Members insert mail links" ON "public"."mail_links" FOR INSERT TO "authenticated" WITH CHECK ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) AND (EXISTS ( SELECT 1
   FROM "public"."mail_messages" "m"
  WHERE (("m"."id" = "mail_links"."mail_message_id") AND ("m"."workspace_id" = "mail_links"."workspace_id")))) AND (EXISTS ( SELECT 1
   FROM ("public"."board_items" "i"
     JOIN "public"."boards" "b" ON (("b"."id" = "i"."board_id")))
  WHERE (("i"."id" = "mail_links"."item_id") AND ("b"."workspace_id" = "mail_links"."workspace_id"))))));



CREATE POLICY "Members insert own favorites" ON "public"."board_favorites" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) AND "public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")) AND (EXISTS ( SELECT 1
   FROM "public"."boards" "b"
  WHERE (("b"."id" = "board_favorites"."board_id") AND ("b"."workspace_id" = "board_favorites"."workspace_id"))))));



CREATE POLICY "Members read mail links" ON "public"."mail_links" FOR SELECT TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Members select own favorites" ON "public"."board_favorites" FOR SELECT TO "authenticated" USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "No delete activity logs" ON "public"."activity_log" FOR DELETE USING (false);



CREATE POLICY "No update activity logs" ON "public"."activity_log" FOR UPDATE USING (false);



CREATE POLICY "Owners can delete own views" ON "public"."board_views" FOR DELETE USING (("owner_id" = "auth"."uid"()));



CREATE POLICY "Owners can update own views" ON "public"."board_views" FOR UPDATE USING (("owner_id" = "auth"."uid"())) WITH CHECK (("owner_id" = "auth"."uid"()));



CREATE POLICY "Service role can insert audit logs" ON "public"."audit_logs" FOR INSERT TO "service_role" WITH CHECK (true);



CREATE POLICY "Service role can insert webhook logs" ON "public"."webhook_logs" FOR INSERT TO "service_role" WITH CHECK (true);



CREATE POLICY "Super admins can read audit logs" ON "public"."audit_logs" FOR SELECT TO "authenticated" USING ("public"."is_super_admin"(( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "System can insert webhook events" ON "public"."orbit_webhook_events" FOR INSERT TO "service_role" WITH CHECK (true);



CREATE POLICY "Update board columns" ON "public"."board_columns" FOR UPDATE USING ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"())) WITH CHECK ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()));



CREATE POLICY "Update board groups" ON "public"."board_groups" FOR UPDATE USING ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"())) WITH CHECK ("public"."can_manage_workspace"("public"."get_workspace_from_board"("board_id"), "auth"."uid"()));



CREATE POLICY "Update board items" ON "public"."board_items" FOR UPDATE USING ("public"."can_edit_board_items"("board_id", "auth"."uid"())) WITH CHECK ("public"."can_edit_board_items"("board_id", "auth"."uid"()));



CREATE POLICY "Update item cells" ON "public"."item_cells" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."board_items" "bi"
  WHERE (("bi"."id" = "item_cells"."item_id") AND "public"."can_edit_board_items"("bi"."board_id", "auth"."uid"()))))) WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."board_items" "bi"
  WHERE (("bi"."id" = "item_cells"."item_id") AND "public"."can_edit_board_items"("bi"."board_id", "auth"."uid"())))) AND ("auth"."uid"() = "updated_by")));



CREATE POLICY "Update own comments" ON "public"."item_comments" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Update own notifications" ON "public"."notifications" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can acknowledge broadcasts" ON "public"."broadcast_acknowledgements" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can create AI runs" ON "public"."ai_runs" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."is_workspace_member"("workspace_id", "auth"."uid"())));



CREATE POLICY "Users can create dependencies for editable items" ON "public"."item_dependencies" FOR INSERT TO "authenticated" WITH CHECK ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) AND (EXISTS ( SELECT 1
   FROM ("public"."board_items" "bi"
     JOIN "public"."boards" "b" ON (("b"."id" = "bi"."board_id")))
  WHERE (("bi"."id" = "item_dependencies"."source_item_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid")))))));



CREATE POLICY "Users can create own sessions" ON "public"."station_sessions" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can create their own time entries" ON "public"."time_entries" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND (EXISTS ( SELECT 1
   FROM ("public"."board_items" "bi"
     JOIN "public"."boards" "b" ON (("b"."id" = "bi"."board_id")))
  WHERE (("bi"."id" = "time_entries"."item_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid")))))));



CREATE POLICY "Users can create views" ON "public"."board_views" FOR INSERT TO "authenticated" WITH CHECK ((("owner_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Users can delete dependencies for editable items" ON "public"."item_dependencies" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."board_items" "bi"
     JOIN "public"."boards" "b" ON (("b"."id" = "bi"."board_id")))
  WHERE (("bi"."id" = "item_dependencies"."source_item_id") AND "public"."can_edit_board_items"("b"."id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Users can delete own galaxies" ON "public"."quicklink_galaxies" FOR DELETE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can delete own stations" ON "public"."user_stations" FOR DELETE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can delete their own time entries" ON "public"."time_entries" FOR DELETE TO "authenticated" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Users can insert own audit logs" ON "public"."audit_logs" FOR INSERT TO "authenticated" WITH CHECK (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Users can insert own dock prefs" ON "public"."user_dock_prefs" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can insert own galaxies" ON "public"."quicklink_galaxies" FOR INSERT WITH CHECK ((("created_by" = "auth"."uid"()) AND (("user_id" = "auth"."uid"()) OR (("workspace_id" IS NOT NULL) AND "public"."can_manage_workspace"("workspace_id", "auth"."uid"())))));



CREATE POLICY "Users can insert own help state" ON "public"."user_help_state" FOR INSERT TO "authenticated" WITH CHECK ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Users can insert own profile" ON "public"."profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Users can insert own stations" ON "public"."user_stations" FOR INSERT WITH CHECK ((("user_id" = "auth"."uid"()) AND "public"."is_workspace_member"("workspace_id", "auth"."uid"())));



CREATE POLICY "Users can leave channels" ON "public"."channel_memberships" FOR DELETE USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can leave workspace" ON "public"."workspace_memberships" FOR DELETE USING ((("auth"."uid"() = "user_id") AND ("role" <> 'owner'::"public"."workspace_role")));



CREATE POLICY "Users can manage own ritual completions" ON "public"."ritual_completions" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can manage own station widgets" ON "public"."station_widgets" USING ((EXISTS ( SELECT 1
   FROM "public"."user_stations"
  WHERE (("user_stations"."id" = "station_widgets"."station_id") AND ("user_stations"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can manage quicklinks in own galaxies" ON "public"."quicklinks" USING ((EXISTS ( SELECT 1
   FROM "public"."quicklink_galaxies" "g"
  WHERE (("g"."id" = "quicklinks"."galaxy_id") AND (("g"."user_id" = "auth"."uid"()) OR (("g"."workspace_id" IS NOT NULL) AND "public"."can_manage_workspace"("g"."workspace_id", "auth"."uid"())))))));



CREATE POLICY "Users can read own help state" ON "public"."user_help_state" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Users can see own actions" ON "public"."audit_logs" FOR SELECT TO "authenticated" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Users can update own AI runs" ON "public"."ai_runs" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own dock prefs" ON "public"."user_dock_prefs" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own galaxies or manage workspace galaxies" ON "public"."quicklink_galaxies" FOR UPDATE USING ((("user_id" = "auth"."uid"()) OR (("workspace_id" IS NOT NULL) AND "public"."can_manage_workspace"("workspace_id", "auth"."uid"()))));



CREATE POLICY "Users can update own help state" ON "public"."user_help_state" FOR UPDATE TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") = "user_id")) WITH CHECK ((( SELECT "auth"."uid"() AS "uid") = "user_id"));



CREATE POLICY "Users can update own presence" ON "public"."user_presence" FOR INSERT WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own presence status" ON "public"."user_presence" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own profile" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "Users can update own sessions" ON "public"."station_sessions" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update own stations" ON "public"."user_stations" FOR UPDATE USING (("user_id" = "auth"."uid"())) WITH CHECK (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can update their own time entries" ON "public"."time_entries" FOR UPDATE TO "authenticated" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Users can view dependencies for accessible items" ON "public"."item_dependencies" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."board_items" "bi"
     JOIN "public"."boards" "b" ON (("b"."id" = "bi"."board_id")))
  WHERE (("bi"."id" = "item_dependencies"."source_item_id") AND "public"."is_workspace_member"("b"."workspace_id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Users can view own AI runs" ON "public"."ai_runs" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR "public"."can_manage_workspace"("workspace_id", "auth"."uid"())));



CREATE POLICY "Users can view own acknowledgements" ON "public"."broadcast_acknowledgements" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view own and shared galaxies" ON "public"."quicklink_galaxies" FOR SELECT USING ((("user_id" = "auth"."uid"()) OR (("workspace_id" IS NOT NULL) AND "public"."is_workspace_member"("workspace_id", "auth"."uid"()) AND ("visibility" <> 'personal'::"public"."quicklink_visibility"))));



CREATE POLICY "Users can view own dock prefs" ON "public"."user_dock_prefs" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view own private views" ON "public"."board_views" FOR SELECT TO "authenticated" USING ((("owner_id" = ( SELECT "auth"."uid"() AS "uid")) OR (("visibility" = 'shared'::"public"."view_visibility") AND "public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "Users can view own profile" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Users can view own sessions" ON "public"."station_sessions" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view own stations" ON "public"."user_stations" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view quicklinks in accessible galaxies" ON "public"."quicklinks" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."quicklink_galaxies" "g"
  WHERE (("g"."id" = "quicklinks"."galaxy_id") AND (("g"."user_id" = "auth"."uid"()) OR (("g"."workspace_id" IS NOT NULL) AND "public"."is_workspace_member"("g"."workspace_id", "auth"."uid"()) AND ("g"."visibility" <> 'personal'::"public"."quicklink_visibility")))))));



CREATE POLICY "Users can view time entries for accessible items" ON "public"."time_entries" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."board_items" "bi"
     JOIN "public"."boards" "b" ON (("b"."id" = "bi"."board_id")))
  WHERE (("bi"."id" = "time_entries"."item_id") AND "public"."is_workspace_member"("b"."workspace_id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Users can view workspace member profiles" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."workspace_memberships" "mine"
     JOIN "public"."workspace_memberships" "theirs" ON (("theirs"."workspace_id" = "mine"."workspace_id")))
  WHERE (("mine"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("mine"."status" = 'active'::"public"."membership_status") AND ("theirs"."user_id" = "profiles"."id") AND ("theirs"."status" = 'active'::"public"."membership_status")))));



CREATE POLICY "Users manage own assistant messages" ON "public"."assistant_messages" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."assistant_threads" "t"
  WHERE (("t"."id" = "assistant_messages"."thread_id") AND ("t"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("t"."workspace_id", ( SELECT "auth"."uid"() AS "uid")))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."assistant_threads" "t"
  WHERE (("t"."id" = "assistant_messages"."thread_id") AND ("t"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("t"."workspace_id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Users manage own assistant threads" ON "public"."assistant_threads" TO "authenticated" USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")))) WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Users manage own mail accounts" ON "public"."mail_accounts" TO "authenticated" USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")))) WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Users manage own notification prefs" ON "public"."user_notification_prefs" TO "authenticated" USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")))) WITH CHECK ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Users read own mailbox" ON "public"."mail_messages" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."mail_accounts" "a"
  WHERE (("a"."id" = "mail_messages"."account_id") AND ("a"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("a"."workspace_id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Users write own mailbox" ON "public"."mail_messages" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."mail_accounts" "a"
  WHERE (("a"."id" = "mail_messages"."account_id") AND ("a"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("a"."workspace_id", ( SELECT "auth"."uid"() AS "uid")))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."mail_accounts" "a"
  WHERE (("a"."id" = "mail_messages"."account_id") AND ("a"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND "public"."is_workspace_member"("a"."workspace_id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "View activity logs" ON "public"."activity_log" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "View board columns" ON "public"."board_columns" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View board groups" ON "public"."board_groups" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View board items" ON "public"."board_items" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View board memberships" ON "public"."board_memberships" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("board_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View item attachments" ON "public"."item_attachments" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("public"."get_board_from_item"("item_id"), ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View item cells" ON "public"."item_cells" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("public"."get_board_from_item"("item_id"), ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View item comments" ON "public"."item_comments" FOR SELECT TO "authenticated" USING ("public"."can_view_board"("public"."get_board_from_item"("item_id"), ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "View own notifications" ON "public"."notifications" FOR SELECT USING (("auth"."uid"() = "user_id"));



CREATE POLICY "Webhook logs viewable by admins" ON "public"."webhook_logs" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."webhooks" "w"
  WHERE (("w"."id" = "webhook_logs"."webhook_id") AND "public"."can_manage_workspace"("w"."workspace_id", ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "Workspace admins can add members" ON "public"."workspace_memberships" FOR INSERT WITH CHECK ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can create channels" ON "public"."workspace_channels" FOR INSERT WITH CHECK (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) OR (("type" = 'public'::"public"."channel_type") AND "public"."is_workspace_member"("workspace_id", "auth"."uid"()))));



CREATE POLICY "Workspace admins can create webhooks" ON "public"."webhooks" FOR INSERT TO "authenticated" WITH CHECK (("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) AND ("created_by" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Workspace admins can delete boards" ON "public"."boards" FOR DELETE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can delete invitations" ON "public"."workspace_invitations" FOR DELETE TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can delete webhooks" ON "public"."webhooks" FOR DELETE TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Workspace admins can insert invitations" ON "public"."workspace_invitations" FOR INSERT TO "authenticated" WITH CHECK ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage broadcasts" ON "public"."broadcasts" USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage integration secrets" ON "public"."orbit_integration_secrets" USING ((EXISTS ( SELECT 1
   FROM "public"."orbit_integrations" "oi"
  WHERE (("oi"."id" = "orbit_integration_secrets"."integration_id") AND "public"."is_workspace_admin"("oi"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace admins can manage integrations" ON "public"."integration_connections" USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage integrations" ON "public"."orbit_integrations" USING ("public"."is_workspace_admin"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage rituals" ON "public"."orbit_rituals" USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage signal cache" ON "public"."orbit_signal_cache" USING ("public"."is_workspace_admin"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage tool categories" ON "public"."orbit_tool_categories" USING ("public"."is_workspace_admin"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can manage tools" ON "public"."orbit_tools" USING ("public"."is_workspace_admin"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can read help analytics" ON "public"."help_event_counts" FOR SELECT TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Workspace admins can remove members" ON "public"."workspace_memberships" FOR DELETE USING (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) AND ("public"."is_workspace_owner"("workspace_id", "auth"."uid"()) OR ("public"."workspace_role"("workspace_id", "user_id") <> 'owner'::"text"))));



CREATE POLICY "Workspace admins can update invitations" ON "public"."workspace_invitations" FOR UPDATE TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"())) WITH CHECK ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can update memberships" ON "public"."workspace_memberships" FOR UPDATE USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"())) WITH CHECK (("public"."can_manage_workspace"("workspace_id", "auth"."uid"()) AND (("role" <> 'owner'::"public"."workspace_role") OR "public"."is_workspace_owner"("workspace_id", "auth"."uid"()))));



CREATE POLICY "Workspace admins can update webhooks" ON "public"."webhooks" FOR UPDATE TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid"))) WITH CHECK ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Workspace admins can view all completions" ON "public"."ritual_completions" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."orbit_rituals" "r"
  WHERE (("r"."id" = "ritual_completions"."ritual_id") AND "public"."can_manage_workspace"("r"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace admins can view invitations" ON "public"."workspace_invitations" FOR SELECT TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can view webhook events" ON "public"."orbit_webhook_events" FOR SELECT USING ("public"."is_workspace_admin"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace admins can view webhooks" ON "public"."webhooks" FOR SELECT TO "authenticated" USING ("public"."can_manage_workspace"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Workspace members can create boards" ON "public"."boards" FOR INSERT WITH CHECK (("public"."is_workspace_member"("workspace_id", "auth"."uid"()) AND ("public"."workspace_role"("workspace_id", "auth"."uid"()) = ANY (ARRAY['owner'::"text", 'admin'::"text", 'member'::"text"])) AND ("auth"."uid"() = "created_by")));



CREATE POLICY "Workspace members can create folders" ON "public"."board_folders" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) AND ("public"."workspace_role"("workspace_id", ( SELECT "auth"."uid"() AS "uid")) = ANY (ARRAY['owner'::"text", 'admin'::"text", 'member'::"text"])) AND ("created_by" = ( SELECT "auth"."uid"() AS "uid"))));



CREATE POLICY "Workspace members can view accessible channels" ON "public"."workspace_channels" FOR SELECT USING ("public"."can_access_channel"("id", "auth"."uid"()));



CREATE POLICY "Workspace members can view active broadcasts" ON "public"."broadcasts" FOR SELECT USING (("public"."is_workspace_member"("workspace_id", "auth"."uid"()) AND (("status" = 'active'::"public"."broadcast_status") OR ("created_by" = "auth"."uid"()) OR "public"."can_manage_workspace"("workspace_id", "auth"."uid"()))));



CREATE POLICY "Workspace members can view automation events" ON "public"."automation_events" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."automation_runs" "ar"
     JOIN "public"."automation_rules" "arule" ON (("arule"."id" = "ar"."rule_id")))
  WHERE (("ar"."id" = "automation_events"."run_id") AND "public"."is_workspace_member"("arule"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace members can view column restrictions" ON "public"."column_restrictions" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."board_columns" "bc"
     JOIN "public"."boards" "b" ON (("b"."id" = "bc"."board_id")))
  WHERE (("bc"."id" = "column_restrictions"."column_id") AND "public"."is_workspace_member"("b"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace members can view dashboards" ON "public"."dashboards" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view folders" ON "public"."board_folders" FOR SELECT TO "authenticated" USING ("public"."is_workspace_member"("workspace_id", ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "Workspace members can view integration signals" ON "public"."integration_signals" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."integration_connections" "ic"
  WHERE (("ic"."id" = "integration_signals"."connection_id") AND "public"."is_workspace_member"("ic"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace members can view memberships" ON "public"."workspace_memberships" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view presence" ON "public"."user_presence" FOR SELECT USING ((("workspace_id" IS NULL) OR "public"."is_workspace_member"("workspace_id", "auth"."uid"())));



CREATE POLICY "Workspace members can view rituals" ON "public"."orbit_rituals" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view rules" ON "public"."automation_rules" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view runs" ON "public"."automation_runs" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."automation_rules" "ar"
  WHERE (("ar"."id" = "automation_runs"."rule_id") AND "public"."is_workspace_member"("ar"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace members can view signal cache" ON "public"."orbit_signal_cache" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view templates" ON "public"."board_templates" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view tool categories" ON "public"."orbit_tool_categories" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view tools" ON "public"."orbit_tools" FOR SELECT USING ("public"."is_workspace_member"("workspace_id", "auth"."uid"()));



CREATE POLICY "Workspace members can view widgets" ON "public"."dashboard_widgets" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."dashboards" "d"
  WHERE (("d"."id" = "dashboard_widgets"."dashboard_id") AND "public"."is_workspace_member"("d"."workspace_id", "auth"."uid"())))));



CREATE POLICY "Workspace members can view workspace" ON "public"."workspaces" FOR SELECT USING ("public"."is_workspace_member"("id", "auth"."uid"()));



CREATE POLICY "Workspace owners can delete workspace" ON "public"."workspaces" FOR DELETE USING ("public"."is_workspace_owner"("id", "auth"."uid"()));



CREATE POLICY "Workspace owners can update workspace" ON "public"."workspaces" FOR UPDATE USING ("public"."is_workspace_owner"("id", "auth"."uid"())) WITH CHECK ("public"."is_workspace_owner"("id", "auth"."uid"()));



ALTER TABLE "public"."activity_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ai_runs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."assistant_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."assistant_threads" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."automation_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."automation_rules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."automation_runs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_columns" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_favorites" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_folders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_groups" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_guests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_memberships" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."board_views" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."boards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."broadcast_acknowledgements" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."broadcasts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."channel_memberships" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."channel_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."column_restrictions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dashboard_widgets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dashboards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."file_objects" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."form_submissions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."help_event_counts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."import_jobs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."integration_connections" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."integration_signals" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_attachments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_cells" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_comments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."item_dependencies" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_account_secrets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_accounts" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_idempotency" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_jobs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_links" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."mail_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_integration_secrets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_integrations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_rituals" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_signal_cache" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_tool_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_tools" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orbit_webhook_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."public_forms" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."quicklink_galaxies" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."quicklinks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ritual_completions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."role_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."station_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."station_widgets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."time_entries" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."transactional_email_ledger" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_dock_prefs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_help_state" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_notification_prefs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_presence" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."user_stations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."webhook_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."webhooks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."work_docs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspace_app_secrets" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspace_channels" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspace_invitations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspace_memberships" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."workspaces" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";
GRANT USAGE ON SCHEMA "public" TO "board_sync_reader";






















































































































































REVOKE ALL ON FUNCTION "public"."acknowledge_broadcast"("p_broadcast_id" "uuid", "p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."acknowledge_broadcast"("p_broadcast_id" "uuid", "p_user_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."acknowledge_broadcast"("p_broadcast_id" "uuid", "p_user_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."add_workspace_owner"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."add_workspace_owner"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."apply_role_template"("p_station_id" "uuid", "p_role" "public"."station_role") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."apply_role_template"("p_station_id" "uuid", "p_role" "public"."station_role") TO "service_role";
GRANT ALL ON FUNCTION "public"."apply_role_template"("p_station_id" "uuid", "p_role" "public"."station_role") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."auto_seed_workspace_tools"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."auto_seed_workspace_tools"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."board_list_schema_migrations"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."board_list_schema_migrations"() TO "service_role";
GRANT ALL ON FUNCTION "public"."board_list_schema_migrations"() TO "board_sync_reader";



REVOKE ALL ON FUNCTION "public"."can_access_channel"("ch_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_access_channel"("ch_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_access_channel"("ch_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."can_comment_board"("b_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_comment_board"("b_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_comment_board"("b_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."can_edit_board"("b_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_edit_board"("b_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_edit_board"("b_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."can_edit_board_items"("b_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_edit_board_items"("b_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_edit_board_items"("b_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."can_edit_column"("col_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_edit_column"("col_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_edit_column"("col_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."can_manage_workspace"("ws_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_manage_workspace"("ws_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_manage_workspace"("ws_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."can_view_board"("b_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_view_board"("b_id" "uuid", "uid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_view_board"("b_id" "uuid", "uid" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."can_view_column"("col_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."can_view_column"("col_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."can_view_column"("col_id" "uuid", "uid" "uuid") TO "authenticated";



GRANT ALL ON FUNCTION "public"."check_dependency_not_self"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_dependency_not_self"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_dependency_not_self"() TO "service_role";



GRANT ALL ON FUNCTION "public"."check_parent_not_circular"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_parent_not_circular"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_parent_not_circular"() TO "service_role";



GRANT ALL ON FUNCTION "public"."compute_signal_expires_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."compute_signal_expires_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_signal_expires_at"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_board_channel"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_board_channel"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_board_from_template"("p_template_id" "uuid", "p_board_name" "text", "p_workspace_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_board_from_template"("p_template_id" "uuid", "p_board_name" "text", "p_workspace_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_default_board_columns"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_default_board_columns"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_default_board_groups"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_default_board_groups"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_default_channels"("ws_id" "uuid", "creator_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_default_channels"("ws_id" "uuid", "creator_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."create_default_dashboard"("p_workspace_id" "uuid", "p_created_by" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."create_default_dashboard"("p_workspace_id" "uuid", "p_created_by" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."duplicate_board"("source_id" "uuid", "new_name" "text", "include_items" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."duplicate_board"("source_id" "uuid", "new_name" "text", "include_items" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."duplicate_board"("source_id" "uuid", "new_name" "text", "include_items" boolean) TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_board_from_item"("i_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_board_from_item"("i_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_board_from_item"("i_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_or_create_station"("p_user_id" "uuid", "p_workspace_id" "uuid", "p_role" "public"."station_role") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_or_create_station"("p_user_id" "uuid", "p_workspace_id" "uuid", "p_role" "public"."station_role") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_public_form_by_slug"("p_slug" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_public_form_by_slug"("p_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_public_form_by_slug"("p_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_public_form_by_slug"("p_slug" "text") TO "service_role";



GRANT ALL ON TABLE "public"."board_items" TO "anon";
GRANT ALL ON TABLE "public"."board_items" TO "authenticated";
GRANT ALL ON TABLE "public"."board_items" TO "service_role";



GRANT ALL ON FUNCTION "public"."get_subitems"("p_item_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_subitems"("p_item_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_subitems"("p_item_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_tool_signal_value"("ws_id" "uuid", "tool_signal_key" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_tool_signal_value"("ws_id" "uuid", "tool_signal_key" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_workspace_from_board"("b_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_workspace_from_board"("b_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."get_workspace_from_board"("b_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."get_workspace_from_item"("i_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_workspace_from_item"("i_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."get_workspace_from_item"("i_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."guard_profiles_super_admin"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."guard_profiles_super_admin"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_cell_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."increment_cell_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_cell_version"() TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_form_submission_count"() TO "anon";
GRANT ALL ON FUNCTION "public"."increment_form_submission_count"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_form_submission_count"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_item_version"() TO "anon";
GRANT ALL ON FUNCTION "public"."increment_item_version"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_item_version"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_board_guest"("b_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_board_guest"("b_id" "uuid", "uid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_board_guest"("b_id" "uuid", "uid" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_channel_member"("ch_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_channel_member"("ch_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."is_channel_member"("ch_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."is_super_admin"("uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_super_admin"("uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."is_super_admin"("uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."is_workspace_admin"("ws_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_workspace_admin"("ws_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."is_workspace_admin"("ws_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."is_workspace_guest"("ws_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_workspace_guest"("ws_id" "uuid", "uid" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_workspace_guest"("ws_id" "uuid", "uid" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_workspace_member"("ws_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_workspace_member"("ws_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."is_workspace_member"("ws_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."is_workspace_owner"("ws_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_workspace_owner"("ws_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."is_workspace_owner"("ws_id" "uuid", "uid" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."purge_deleted_records"("days_old" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."purge_deleted_records"("days_old" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."restore_board"("b_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."restore_board"("b_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."restore_board"("b_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."restore_item"("i_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."restore_item"("i_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."seed_test_data"("test_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."seed_test_data"("test_user_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."seed_workspace_tools"("ws_id" "uuid", "creator_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."seed_workspace_tools"("ws_id" "uuid", "creator_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) TO "service_role";



REVOKE ALL ON FUNCTION "public"."soft_delete_board"("b_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."soft_delete_board"("b_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."soft_delete_board"("b_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."soft_delete_item"("i_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."soft_delete_item"("i_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."storage_workspace_id"("object_name" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."storage_workspace_id"("object_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."storage_workspace_id"("object_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."storage_workspace_id"("object_name" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."submit_public_form"("p_form_id" "uuid", "p_data" "jsonb", "p_ip_address" "text", "p_user_agent" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."submit_public_form"("p_form_id" "uuid", "p_data" "jsonb", "p_ip_address" "text", "p_user_agent" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."submit_public_form"("p_form_id" "uuid", "p_data" "jsonb", "p_ip_address" "text", "p_user_agent" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."submit_public_form"("p_form_id" "uuid", "p_data" "jsonb", "p_ip_address" "text", "p_user_agent" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."track_quicklink_click"("p_link_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."track_quicklink_click"("p_link_id" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."track_quicklink_click"("p_link_id" "uuid") TO "authenticated";



GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."upsert_signal_cache"("p_workspace_id" "uuid", "p_integration_key" "text", "p_signal_key" "text", "p_value" integer, "p_payload" "jsonb", "p_href" "text", "p_label" "text", "p_severity" "text", "p_ttl_seconds" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."upsert_signal_cache"("p_workspace_id" "uuid", "p_integration_key" "text", "p_signal_key" "text", "p_value" integer, "p_payload" "jsonb", "p_href" "text", "p_label" "text", "p_severity" "text", "p_ttl_seconds" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."workspace_role"("ws_id" "uuid", "uid" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."workspace_role"("ws_id" "uuid", "uid" "uuid") TO "service_role";
GRANT ALL ON FUNCTION "public"."workspace_role"("ws_id" "uuid", "uid" "uuid") TO "authenticated";


















GRANT ALL ON TABLE "public"."activity_log" TO "anon";
GRANT ALL ON TABLE "public"."activity_log" TO "authenticated";
GRANT ALL ON TABLE "public"."activity_log" TO "service_role";



GRANT ALL ON TABLE "public"."ai_runs" TO "anon";
GRANT ALL ON TABLE "public"."ai_runs" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_runs" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."assistant_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."assistant_messages" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."assistant_threads" TO "authenticated";
GRANT ALL ON TABLE "public"."assistant_threads" TO "service_role";



GRANT ALL ON TABLE "public"."audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";



GRANT ALL ON TABLE "public"."automation_events" TO "anon";
GRANT ALL ON TABLE "public"."automation_events" TO "authenticated";
GRANT ALL ON TABLE "public"."automation_events" TO "service_role";



GRANT ALL ON TABLE "public"."automation_rules" TO "anon";
GRANT ALL ON TABLE "public"."automation_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."automation_rules" TO "service_role";



GRANT ALL ON TABLE "public"."automation_runs" TO "anon";
GRANT ALL ON TABLE "public"."automation_runs" TO "authenticated";
GRANT ALL ON TABLE "public"."automation_runs" TO "service_role";



GRANT ALL ON TABLE "public"."board_columns" TO "anon";
GRANT ALL ON TABLE "public"."board_columns" TO "authenticated";
GRANT ALL ON TABLE "public"."board_columns" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN ON TABLE "public"."board_favorites" TO "authenticated";
GRANT ALL ON TABLE "public"."board_favorites" TO "service_role";



GRANT ALL ON TABLE "public"."board_folders" TO "anon";
GRANT ALL ON TABLE "public"."board_folders" TO "authenticated";
GRANT ALL ON TABLE "public"."board_folders" TO "service_role";



GRANT ALL ON TABLE "public"."board_groups" TO "anon";
GRANT ALL ON TABLE "public"."board_groups" TO "authenticated";
GRANT ALL ON TABLE "public"."board_groups" TO "service_role";



GRANT ALL ON TABLE "public"."board_guests" TO "anon";
GRANT ALL ON TABLE "public"."board_guests" TO "authenticated";
GRANT ALL ON TABLE "public"."board_guests" TO "service_role";



GRANT ALL ON TABLE "public"."board_memberships" TO "anon";
GRANT ALL ON TABLE "public"."board_memberships" TO "authenticated";
GRANT ALL ON TABLE "public"."board_memberships" TO "service_role";



GRANT ALL ON TABLE "public"."board_templates" TO "anon";
GRANT ALL ON TABLE "public"."board_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."board_templates" TO "service_role";



GRANT ALL ON TABLE "public"."board_views" TO "anon";
GRANT ALL ON TABLE "public"."board_views" TO "authenticated";
GRANT ALL ON TABLE "public"."board_views" TO "service_role";



GRANT ALL ON TABLE "public"."boards" TO "anon";
GRANT ALL ON TABLE "public"."boards" TO "authenticated";
GRANT ALL ON TABLE "public"."boards" TO "service_role";



GRANT ALL ON TABLE "public"."broadcast_acknowledgements" TO "anon";
GRANT ALL ON TABLE "public"."broadcast_acknowledgements" TO "authenticated";
GRANT ALL ON TABLE "public"."broadcast_acknowledgements" TO "service_role";



GRANT ALL ON TABLE "public"."broadcasts" TO "anon";
GRANT ALL ON TABLE "public"."broadcasts" TO "authenticated";
GRANT ALL ON TABLE "public"."broadcasts" TO "service_role";



GRANT ALL ON TABLE "public"."channel_memberships" TO "anon";
GRANT ALL ON TABLE "public"."channel_memberships" TO "authenticated";
GRANT ALL ON TABLE "public"."channel_memberships" TO "service_role";



GRANT ALL ON TABLE "public"."channel_messages" TO "anon";
GRANT ALL ON TABLE "public"."channel_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."channel_messages" TO "service_role";



GRANT ALL ON TABLE "public"."column_restrictions" TO "anon";
GRANT ALL ON TABLE "public"."column_restrictions" TO "authenticated";
GRANT ALL ON TABLE "public"."column_restrictions" TO "service_role";



GRANT ALL ON TABLE "public"."dashboard_widgets" TO "anon";
GRANT ALL ON TABLE "public"."dashboard_widgets" TO "authenticated";
GRANT ALL ON TABLE "public"."dashboard_widgets" TO "service_role";



GRANT ALL ON TABLE "public"."dashboards" TO "anon";
GRANT ALL ON TABLE "public"."dashboards" TO "authenticated";
GRANT ALL ON TABLE "public"."dashboards" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."file_objects" TO "authenticated";
GRANT ALL ON TABLE "public"."file_objects" TO "service_role";



GRANT ALL ON TABLE "public"."form_submissions" TO "anon";
GRANT ALL ON TABLE "public"."form_submissions" TO "authenticated";
GRANT ALL ON TABLE "public"."form_submissions" TO "service_role";



GRANT ALL ON TABLE "public"."help_event_counts" TO "service_role";
GRANT SELECT ON TABLE "public"."help_event_counts" TO "authenticated";



GRANT ALL ON TABLE "public"."import_jobs" TO "anon";
GRANT ALL ON TABLE "public"."import_jobs" TO "authenticated";
GRANT ALL ON TABLE "public"."import_jobs" TO "service_role";



GRANT ALL ON TABLE "public"."integration_connections" TO "anon";
GRANT ALL ON TABLE "public"."integration_connections" TO "authenticated";
GRANT ALL ON TABLE "public"."integration_connections" TO "service_role";



GRANT ALL ON TABLE "public"."integration_signals" TO "anon";
GRANT ALL ON TABLE "public"."integration_signals" TO "authenticated";
GRANT ALL ON TABLE "public"."integration_signals" TO "service_role";



GRANT ALL ON TABLE "public"."item_attachments" TO "anon";
GRANT ALL ON TABLE "public"."item_attachments" TO "authenticated";
GRANT ALL ON TABLE "public"."item_attachments" TO "service_role";



GRANT ALL ON TABLE "public"."item_cells" TO "anon";
GRANT ALL ON TABLE "public"."item_cells" TO "authenticated";
GRANT ALL ON TABLE "public"."item_cells" TO "service_role";



GRANT ALL ON TABLE "public"."item_comments" TO "anon";
GRANT ALL ON TABLE "public"."item_comments" TO "authenticated";
GRANT ALL ON TABLE "public"."item_comments" TO "service_role";



GRANT ALL ON TABLE "public"."item_dependencies" TO "anon";
GRANT ALL ON TABLE "public"."item_dependencies" TO "authenticated";
GRANT ALL ON TABLE "public"."item_dependencies" TO "service_role";



GRANT ALL ON TABLE "public"."mail_account_secrets" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."mail_accounts" TO "authenticated";
GRANT ALL ON TABLE "public"."mail_accounts" TO "service_role";



GRANT ALL ON TABLE "public"."mail_idempotency" TO "service_role";



GRANT ALL ON TABLE "public"."mail_jobs" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN ON TABLE "public"."mail_links" TO "authenticated";
GRANT ALL ON TABLE "public"."mail_links" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."mail_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."mail_messages" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_integration_secrets" TO "anon";
GRANT ALL ON TABLE "public"."orbit_integration_secrets" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_integration_secrets" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_integrations" TO "anon";
GRANT ALL ON TABLE "public"."orbit_integrations" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_integrations" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_rituals" TO "anon";
GRANT ALL ON TABLE "public"."orbit_rituals" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_rituals" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_signal_cache" TO "anon";
GRANT ALL ON TABLE "public"."orbit_signal_cache" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_signal_cache" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_tool_categories" TO "anon";
GRANT ALL ON TABLE "public"."orbit_tool_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_tool_categories" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_tools" TO "anon";
GRANT ALL ON TABLE "public"."orbit_tools" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_tools" TO "service_role";



GRANT ALL ON TABLE "public"."orbit_webhook_events" TO "anon";
GRANT ALL ON TABLE "public"."orbit_webhook_events" TO "authenticated";
GRANT ALL ON TABLE "public"."orbit_webhook_events" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."public_forms" TO "anon";
GRANT ALL ON TABLE "public"."public_forms" TO "authenticated";
GRANT ALL ON TABLE "public"."public_forms" TO "service_role";



GRANT ALL ON TABLE "public"."quicklink_galaxies" TO "anon";
GRANT ALL ON TABLE "public"."quicklink_galaxies" TO "authenticated";
GRANT ALL ON TABLE "public"."quicklink_galaxies" TO "service_role";



GRANT ALL ON TABLE "public"."quicklinks" TO "anon";
GRANT ALL ON TABLE "public"."quicklinks" TO "authenticated";
GRANT ALL ON TABLE "public"."quicklinks" TO "service_role";



GRANT ALL ON TABLE "public"."ritual_completions" TO "anon";
GRANT ALL ON TABLE "public"."ritual_completions" TO "authenticated";
GRANT ALL ON TABLE "public"."ritual_completions" TO "service_role";



GRANT ALL ON TABLE "public"."role_templates" TO "anon";
GRANT ALL ON TABLE "public"."role_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."role_templates" TO "service_role";



GRANT ALL ON TABLE "public"."station_sessions" TO "anon";
GRANT ALL ON TABLE "public"."station_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."station_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."station_widgets" TO "anon";
GRANT ALL ON TABLE "public"."station_widgets" TO "authenticated";
GRANT ALL ON TABLE "public"."station_widgets" TO "service_role";



GRANT ALL ON TABLE "public"."time_entries" TO "anon";
GRANT ALL ON TABLE "public"."time_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."time_entries" TO "service_role";



GRANT ALL ON TABLE "public"."transactional_email_ledger" TO "service_role";



GRANT ALL ON TABLE "public"."user_dock_prefs" TO "anon";
GRANT ALL ON TABLE "public"."user_dock_prefs" TO "authenticated";
GRANT ALL ON TABLE "public"."user_dock_prefs" TO "service_role";



GRANT ALL ON TABLE "public"."user_help_state" TO "authenticated";
GRANT ALL ON TABLE "public"."user_help_state" TO "service_role";



GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE "public"."user_notification_prefs" TO "authenticated";
GRANT ALL ON TABLE "public"."user_notification_prefs" TO "service_role";



GRANT ALL ON TABLE "public"."user_presence" TO "anon";
GRANT ALL ON TABLE "public"."user_presence" TO "authenticated";
GRANT ALL ON TABLE "public"."user_presence" TO "service_role";



GRANT ALL ON TABLE "public"."user_stations" TO "anon";
GRANT ALL ON TABLE "public"."user_stations" TO "authenticated";
GRANT ALL ON TABLE "public"."user_stations" TO "service_role";



GRANT ALL ON TABLE "public"."webhook_logs" TO "anon";
GRANT ALL ON TABLE "public"."webhook_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."webhook_logs" TO "service_role";



GRANT ALL ON TABLE "public"."webhooks" TO "anon";
GRANT ALL ON TABLE "public"."webhooks" TO "authenticated";
GRANT ALL ON TABLE "public"."webhooks" TO "service_role";



GRANT ALL ON TABLE "public"."work_docs" TO "anon";
GRANT ALL ON TABLE "public"."work_docs" TO "authenticated";
GRANT ALL ON TABLE "public"."work_docs" TO "service_role";



GRANT ALL ON TABLE "public"."workspace_app_secrets" TO "service_role";



GRANT ALL ON TABLE "public"."workspace_channels" TO "anon";
GRANT ALL ON TABLE "public"."workspace_channels" TO "authenticated";
GRANT ALL ON TABLE "public"."workspace_channels" TO "service_role";



GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."workspace_invitations" TO "service_role";



GRANT SELECT("id") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("workspace_id") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("email") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("role") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("status") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("accounts_invite_id") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("invited_by") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("expires_at") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("accepted_at") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("accepted_user_id") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT SELECT("created_at") ON TABLE "public"."workspace_invitations" TO "authenticated";



GRANT ALL ON TABLE "public"."workspace_memberships" TO "anon";
GRANT ALL ON TABLE "public"."workspace_memberships" TO "authenticated";
GRANT ALL ON TABLE "public"."workspace_memberships" TO "service_role";



GRANT ALL ON TABLE "public"."workspaces" TO "anon";
GRANT ALL ON TABLE "public"."workspaces" TO "authenticated";
GRANT ALL ON TABLE "public"."workspaces" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































drop extension if exists "pg_net";

revoke delete on table "public"."assistant_messages" from "anon";

revoke insert on table "public"."assistant_messages" from "anon";

revoke references on table "public"."assistant_messages" from "anon";

revoke select on table "public"."assistant_messages" from "anon";

revoke trigger on table "public"."assistant_messages" from "anon";

revoke truncate on table "public"."assistant_messages" from "anon";

revoke update on table "public"."assistant_messages" from "anon";

revoke references on table "public"."assistant_messages" from "authenticated";

revoke trigger on table "public"."assistant_messages" from "authenticated";

revoke truncate on table "public"."assistant_messages" from "authenticated";

revoke delete on table "public"."assistant_threads" from "anon";

revoke insert on table "public"."assistant_threads" from "anon";

revoke references on table "public"."assistant_threads" from "anon";

revoke select on table "public"."assistant_threads" from "anon";

revoke trigger on table "public"."assistant_threads" from "anon";

revoke truncate on table "public"."assistant_threads" from "anon";

revoke update on table "public"."assistant_threads" from "anon";

revoke references on table "public"."assistant_threads" from "authenticated";

revoke trigger on table "public"."assistant_threads" from "authenticated";

revoke truncate on table "public"."assistant_threads" from "authenticated";

revoke delete on table "public"."board_favorites" from "anon";

revoke insert on table "public"."board_favorites" from "anon";

revoke references on table "public"."board_favorites" from "anon";

revoke select on table "public"."board_favorites" from "anon";

revoke trigger on table "public"."board_favorites" from "anon";

revoke truncate on table "public"."board_favorites" from "anon";

revoke update on table "public"."board_favorites" from "anon";

revoke references on table "public"."board_favorites" from "authenticated";

revoke trigger on table "public"."board_favorites" from "authenticated";

revoke truncate on table "public"."board_favorites" from "authenticated";

revoke update on table "public"."board_favorites" from "authenticated";

revoke delete on table "public"."file_objects" from "anon";

revoke insert on table "public"."file_objects" from "anon";

revoke references on table "public"."file_objects" from "anon";

revoke select on table "public"."file_objects" from "anon";

revoke trigger on table "public"."file_objects" from "anon";

revoke truncate on table "public"."file_objects" from "anon";

revoke update on table "public"."file_objects" from "anon";

revoke references on table "public"."file_objects" from "authenticated";

revoke trigger on table "public"."file_objects" from "authenticated";

revoke truncate on table "public"."file_objects" from "authenticated";

revoke delete on table "public"."help_event_counts" from "anon";

revoke insert on table "public"."help_event_counts" from "anon";

revoke references on table "public"."help_event_counts" from "anon";

revoke select on table "public"."help_event_counts" from "anon";

revoke trigger on table "public"."help_event_counts" from "anon";

revoke truncate on table "public"."help_event_counts" from "anon";

revoke update on table "public"."help_event_counts" from "anon";

revoke delete on table "public"."help_event_counts" from "authenticated";

revoke insert on table "public"."help_event_counts" from "authenticated";

revoke references on table "public"."help_event_counts" from "authenticated";

revoke trigger on table "public"."help_event_counts" from "authenticated";

revoke truncate on table "public"."help_event_counts" from "authenticated";

revoke update on table "public"."help_event_counts" from "authenticated";

revoke delete on table "public"."mail_account_secrets" from "anon";

revoke insert on table "public"."mail_account_secrets" from "anon";

revoke references on table "public"."mail_account_secrets" from "anon";

revoke select on table "public"."mail_account_secrets" from "anon";

revoke trigger on table "public"."mail_account_secrets" from "anon";

revoke truncate on table "public"."mail_account_secrets" from "anon";

revoke update on table "public"."mail_account_secrets" from "anon";

revoke delete on table "public"."mail_account_secrets" from "authenticated";

revoke insert on table "public"."mail_account_secrets" from "authenticated";

revoke references on table "public"."mail_account_secrets" from "authenticated";

revoke select on table "public"."mail_account_secrets" from "authenticated";

revoke trigger on table "public"."mail_account_secrets" from "authenticated";

revoke truncate on table "public"."mail_account_secrets" from "authenticated";

revoke update on table "public"."mail_account_secrets" from "authenticated";

revoke delete on table "public"."mail_accounts" from "anon";

revoke insert on table "public"."mail_accounts" from "anon";

revoke references on table "public"."mail_accounts" from "anon";

revoke select on table "public"."mail_accounts" from "anon";

revoke trigger on table "public"."mail_accounts" from "anon";

revoke truncate on table "public"."mail_accounts" from "anon";

revoke update on table "public"."mail_accounts" from "anon";

revoke references on table "public"."mail_accounts" from "authenticated";

revoke trigger on table "public"."mail_accounts" from "authenticated";

revoke truncate on table "public"."mail_accounts" from "authenticated";

revoke delete on table "public"."mail_idempotency" from "anon";

revoke insert on table "public"."mail_idempotency" from "anon";

revoke references on table "public"."mail_idempotency" from "anon";

revoke select on table "public"."mail_idempotency" from "anon";

revoke trigger on table "public"."mail_idempotency" from "anon";

revoke truncate on table "public"."mail_idempotency" from "anon";

revoke update on table "public"."mail_idempotency" from "anon";

revoke delete on table "public"."mail_idempotency" from "authenticated";

revoke insert on table "public"."mail_idempotency" from "authenticated";

revoke references on table "public"."mail_idempotency" from "authenticated";

revoke select on table "public"."mail_idempotency" from "authenticated";

revoke trigger on table "public"."mail_idempotency" from "authenticated";

revoke truncate on table "public"."mail_idempotency" from "authenticated";

revoke update on table "public"."mail_idempotency" from "authenticated";

revoke delete on table "public"."mail_jobs" from "anon";

revoke insert on table "public"."mail_jobs" from "anon";

revoke references on table "public"."mail_jobs" from "anon";

revoke select on table "public"."mail_jobs" from "anon";

revoke trigger on table "public"."mail_jobs" from "anon";

revoke truncate on table "public"."mail_jobs" from "anon";

revoke update on table "public"."mail_jobs" from "anon";

revoke delete on table "public"."mail_jobs" from "authenticated";

revoke insert on table "public"."mail_jobs" from "authenticated";

revoke references on table "public"."mail_jobs" from "authenticated";

revoke select on table "public"."mail_jobs" from "authenticated";

revoke trigger on table "public"."mail_jobs" from "authenticated";

revoke truncate on table "public"."mail_jobs" from "authenticated";

revoke update on table "public"."mail_jobs" from "authenticated";

revoke delete on table "public"."mail_links" from "anon";

revoke insert on table "public"."mail_links" from "anon";

revoke references on table "public"."mail_links" from "anon";

revoke select on table "public"."mail_links" from "anon";

revoke trigger on table "public"."mail_links" from "anon";

revoke truncate on table "public"."mail_links" from "anon";

revoke update on table "public"."mail_links" from "anon";

revoke references on table "public"."mail_links" from "authenticated";

revoke trigger on table "public"."mail_links" from "authenticated";

revoke truncate on table "public"."mail_links" from "authenticated";

revoke update on table "public"."mail_links" from "authenticated";

revoke delete on table "public"."mail_messages" from "anon";

revoke insert on table "public"."mail_messages" from "anon";

revoke references on table "public"."mail_messages" from "anon";

revoke select on table "public"."mail_messages" from "anon";

revoke trigger on table "public"."mail_messages" from "anon";

revoke truncate on table "public"."mail_messages" from "anon";

revoke update on table "public"."mail_messages" from "anon";

revoke references on table "public"."mail_messages" from "authenticated";

revoke trigger on table "public"."mail_messages" from "authenticated";

revoke truncate on table "public"."mail_messages" from "authenticated";

revoke delete on table "public"."transactional_email_ledger" from "anon";

revoke insert on table "public"."transactional_email_ledger" from "anon";

revoke references on table "public"."transactional_email_ledger" from "anon";

revoke select on table "public"."transactional_email_ledger" from "anon";

revoke trigger on table "public"."transactional_email_ledger" from "anon";

revoke truncate on table "public"."transactional_email_ledger" from "anon";

revoke update on table "public"."transactional_email_ledger" from "anon";

revoke delete on table "public"."transactional_email_ledger" from "authenticated";

revoke insert on table "public"."transactional_email_ledger" from "authenticated";

revoke references on table "public"."transactional_email_ledger" from "authenticated";

revoke select on table "public"."transactional_email_ledger" from "authenticated";

revoke trigger on table "public"."transactional_email_ledger" from "authenticated";

revoke truncate on table "public"."transactional_email_ledger" from "authenticated";

revoke update on table "public"."transactional_email_ledger" from "authenticated";

revoke delete on table "public"."user_help_state" from "anon";

revoke insert on table "public"."user_help_state" from "anon";

revoke references on table "public"."user_help_state" from "anon";

revoke select on table "public"."user_help_state" from "anon";

revoke trigger on table "public"."user_help_state" from "anon";

revoke truncate on table "public"."user_help_state" from "anon";

revoke update on table "public"."user_help_state" from "anon";

revoke delete on table "public"."user_notification_prefs" from "anon";

revoke insert on table "public"."user_notification_prefs" from "anon";

revoke references on table "public"."user_notification_prefs" from "anon";

revoke select on table "public"."user_notification_prefs" from "anon";

revoke trigger on table "public"."user_notification_prefs" from "anon";

revoke truncate on table "public"."user_notification_prefs" from "anon";

revoke update on table "public"."user_notification_prefs" from "anon";

revoke references on table "public"."user_notification_prefs" from "authenticated";

revoke trigger on table "public"."user_notification_prefs" from "authenticated";

revoke truncate on table "public"."user_notification_prefs" from "authenticated";

revoke delete on table "public"."workspace_app_secrets" from "anon";

revoke insert on table "public"."workspace_app_secrets" from "anon";

revoke references on table "public"."workspace_app_secrets" from "anon";

revoke select on table "public"."workspace_app_secrets" from "anon";

revoke trigger on table "public"."workspace_app_secrets" from "anon";

revoke truncate on table "public"."workspace_app_secrets" from "anon";

revoke update on table "public"."workspace_app_secrets" from "anon";

revoke delete on table "public"."workspace_app_secrets" from "authenticated";

revoke insert on table "public"."workspace_app_secrets" from "authenticated";

revoke references on table "public"."workspace_app_secrets" from "authenticated";

revoke select on table "public"."workspace_app_secrets" from "authenticated";

revoke trigger on table "public"."workspace_app_secrets" from "authenticated";

revoke truncate on table "public"."workspace_app_secrets" from "authenticated";

revoke update on table "public"."workspace_app_secrets" from "authenticated";

revoke delete on table "public"."workspace_invitations" from "anon";

revoke insert on table "public"."workspace_invitations" from "anon";

revoke references on table "public"."workspace_invitations" from "anon";

revoke select on table "public"."workspace_invitations" from "anon";

revoke trigger on table "public"."workspace_invitations" from "anon";

revoke truncate on table "public"."workspace_invitations" from "anon";

revoke update on table "public"."workspace_invitations" from "anon";

revoke select on table "public"."workspace_invitations" from "authenticated";

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


  create policy "Members can delete workspace attachments"
  on "storage"."objects"
  as permissive
  for delete
  to authenticated
using (((bucket_id = 'attachments'::text) AND public.is_workspace_member(public.storage_workspace_id(name), ( SELECT auth.uid() AS uid))));



  create policy "Members can read workspace attachments"
  on "storage"."objects"
  as permissive
  for select
  to authenticated
using (((bucket_id = 'attachments'::text) AND public.is_workspace_member(public.storage_workspace_id(name), ( SELECT auth.uid() AS uid))));



  create policy "Members can update workspace attachments"
  on "storage"."objects"
  as permissive
  for update
  to authenticated
using (((bucket_id = 'attachments'::text) AND public.is_workspace_member(public.storage_workspace_id(name), ( SELECT auth.uid() AS uid))))
with check (((bucket_id = 'attachments'::text) AND public.is_workspace_member(public.storage_workspace_id(name), ( SELECT auth.uid() AS uid))));



  create policy "Members can upload workspace attachments"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check (((bucket_id = 'attachments'::text) AND public.is_workspace_member(public.storage_workspace_id(name), ( SELECT auth.uid() AS uid))));




-- Privilege reconciliation.
-- A fresh Supabase database grants every new function and table to anon,
-- authenticated and service_role through default privileges. pg_dump records
-- the grants production has but not the revokes, so rebuilds came out more
-- permissive than production. These statements make a rebuild match production.
-- On production they are no-ops (this migration is already recorded as applied).
REVOKE ALL ON FUNCTION "public"."acknowledge_broadcast"("p_broadcast_id" "uuid", "p_user_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."add_workspace_owner"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."add_workspace_owner"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."apply_role_template"("p_station_id" "uuid", "p_role" "public"."station_role") FROM "anon";
REVOKE ALL ON FUNCTION "public"."auto_seed_workspace_tools"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."auto_seed_workspace_tools"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."board_list_schema_migrations"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."board_list_schema_migrations"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."can_access_channel"("ch_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_comment_board"("b_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_edit_board"("b_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_edit_board_items"("b_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_edit_column"("col_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_manage_workspace"("ws_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_view_board"("b_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."can_view_column"("col_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_board_channel"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_board_channel"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."create_board_from_template"("p_template_id" "uuid", "p_board_name" "text", "p_workspace_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_board_from_template"("p_template_id" "uuid", "p_board_name" "text", "p_workspace_id" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."create_default_board_columns"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_default_board_columns"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."create_default_board_groups"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_default_board_groups"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."create_default_channels"("ws_id" "uuid", "creator_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_default_channels"("ws_id" "uuid", "creator_id" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."create_default_dashboard"("p_workspace_id" "uuid", "p_created_by" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."create_default_dashboard"("p_workspace_id" "uuid", "p_created_by" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."duplicate_board"("source_id" "uuid", "new_name" "text", "include_items" boolean) FROM "anon";
REVOKE ALL ON FUNCTION "public"."get_board_from_item"("i_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."get_or_create_station"("p_user_id" "uuid", "p_workspace_id" "uuid", "p_role" "public"."station_role") FROM "anon";
REVOKE ALL ON FUNCTION "public"."get_or_create_station"("p_user_id" "uuid", "p_workspace_id" "uuid", "p_role" "public"."station_role") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."get_tool_signal_value"("ws_id" "uuid", "tool_signal_key" "text") FROM "anon";
REVOKE ALL ON FUNCTION "public"."get_tool_signal_value"("ws_id" "uuid", "tool_signal_key" "text") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."get_workspace_from_board"("b_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."get_workspace_from_item"("i_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."guard_profiles_super_admin"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."guard_profiles_super_admin"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "anon";
REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."increment_help_event"("p_workspace_id" "uuid", "p_event_name" "text", "p_subject_id" "text") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_board_guest"("b_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_channel_member"("ch_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_super_admin"("uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_workspace_admin"("ws_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_workspace_guest"("ws_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_workspace_member"("ws_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."is_workspace_owner"("ws_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."purge_deleted_records"("days_old" integer) FROM "anon";
REVOKE ALL ON FUNCTION "public"."purge_deleted_records"("days_old" integer) FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."restore_board"("b_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."restore_item"("i_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."restore_item"("i_id" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."seed_test_data"("test_user_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."seed_test_data"("test_user_id" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."seed_workspace_tools"("ws_id" "uuid", "creator_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."seed_workspace_tools"("ws_id" "uuid", "creator_id" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."set_workspace_training_mode"("p_workspace_id" "uuid", "p_enabled" boolean) FROM "anon";
REVOKE ALL ON FUNCTION "public"."soft_delete_board"("b_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."soft_delete_item"("i_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."soft_delete_item"("i_id" "uuid") FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."track_quicklink_click"("p_link_id" "uuid") FROM "anon";
REVOKE ALL ON FUNCTION "public"."upsert_signal_cache"("p_workspace_id" "uuid", "p_integration_key" "text", "p_signal_key" "text", "p_value" integer, "p_payload" "jsonb", "p_href" "text", "p_label" "text", "p_severity" "text", "p_ttl_seconds" integer) FROM "anon";
REVOKE ALL ON FUNCTION "public"."upsert_signal_cache"("p_workspace_id" "uuid", "p_integration_key" "text", "p_signal_key" "text", "p_value" integer, "p_payload" "jsonb", "p_href" "text", "p_label" "text", "p_severity" "text", "p_ttl_seconds" integer) FROM "authenticated";
REVOKE ALL ON FUNCTION "public"."workspace_role"("ws_id" "uuid", "uid" "uuid") FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."assistant_messages" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."assistant_threads" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."board_favorites" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."file_objects" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."help_event_counts" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."mail_account_secrets" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."mail_account_secrets" FROM "authenticated";
REVOKE MAINTAIN ON TABLE "public"."mail_accounts" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."mail_idempotency" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."mail_idempotency" FROM "authenticated";
REVOKE MAINTAIN ON TABLE "public"."mail_jobs" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."mail_jobs" FROM "authenticated";
REVOKE MAINTAIN ON TABLE "public"."mail_links" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."mail_messages" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."transactional_email_ledger" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."transactional_email_ledger" FROM "authenticated";
REVOKE MAINTAIN ON TABLE "public"."user_help_state" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."user_notification_prefs" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."workspace_app_secrets" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."workspace_app_secrets" FROM "authenticated";
REVOKE MAINTAIN ON TABLE "public"."workspace_invitations" FROM "anon";
REVOKE MAINTAIN ON TABLE "public"."help_event_counts" FROM "authenticated";
GRANT SELECT("accepted_at") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("accepted_user_id") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("accounts_invite_id") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("created_at") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("email") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("expires_at") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("id") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("invited_by") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("role") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("status") ON TABLE "public"."workspace_invitations" TO "authenticated";
GRANT SELECT("workspace_id") ON TABLE "public"."workspace_invitations" TO "authenticated";
