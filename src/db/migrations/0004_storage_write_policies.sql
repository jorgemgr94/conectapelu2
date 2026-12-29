-- Images are written only by the server, after an access check. Public files are read by their
-- address, which needs no policy, so the browser needs none for these buckets.
DO $$
DECLARE
  policy record;
BEGIN
  FOR policy IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND concat(qual, with_check) ~ '''(avatars|pet-images)'''
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', policy.policyname);
  END LOOP;
END
$$;
