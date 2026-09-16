DROP POLICY IF EXISTS "Read avatars" ON storage.objects;
CREATE POLICY "Read avatars" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Write own avatar" ON storage.objects;
CREATE POLICY "Write own avatar" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Update own avatar" ON storage.objects;
CREATE POLICY "Update own avatar" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Delete own avatar" ON storage.objects;
CREATE POLICY "Delete own avatar" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Read team logos" ON storage.objects;
CREATE POLICY "Read team logos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'team-logos');

DROP POLICY IF EXISTS "Write team logos" ON storage.objects;
CREATE POLICY "Write team logos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'team-logos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Update team logos" ON storage.objects;
CREATE POLICY "Update team logos" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'team-logos' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Delete team logos" ON storage.objects;
CREATE POLICY "Delete team logos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'team-logos' AND (storage.foldername(name))[1] = auth.uid()::text);
