-- Private attachments bucket. Paths: {workspace_id}/{board_id}/{item_id}/{filename}

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('attachments', 'attachments', false, 52428800)
ON CONFLICT (id) DO UPDATE
SET public = excluded.public,
    file_size_limit = excluded.file_size_limit;

CREATE OR REPLACE FUNCTION public.storage_workspace_id(object_name text)
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN (storage.foldername(object_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN (storage.foldername(object_name))[1]::uuid
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION public.storage_workspace_id(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.storage_workspace_id(text) TO authenticated, service_role;

DROP POLICY IF EXISTS "Members can read workspace attachments" ON storage.objects;
CREATE POLICY "Members can read workspace attachments"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'attachments'
    AND public.is_workspace_member(public.storage_workspace_id(name), (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Members can upload workspace attachments" ON storage.objects;
CREATE POLICY "Members can upload workspace attachments"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'attachments'
    AND public.is_workspace_member(public.storage_workspace_id(name), (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Members can update workspace attachments" ON storage.objects;
CREATE POLICY "Members can update workspace attachments"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'attachments'
    AND public.is_workspace_member(public.storage_workspace_id(name), (SELECT auth.uid()))
  )
  WITH CHECK (
    bucket_id = 'attachments'
    AND public.is_workspace_member(public.storage_workspace_id(name), (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Members can delete workspace attachments" ON storage.objects;
CREATE POLICY "Members can delete workspace attachments"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'attachments'
    AND public.is_workspace_member(public.storage_workspace_id(name), (SELECT auth.uid()))
  );
