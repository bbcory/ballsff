-- Chat photo uploads must land in the uploader's own folder (every upload in the app
-- already does: "<user id>/<random>.jpg"). Together with 0228 this means a message can
-- only ever point at the sender's own photo.
DROP POLICY IF EXISTS "Members upload chat images" ON storage.objects;
CREATE POLICY "Members upload chat images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-images'
    AND owner = auth.uid()
    AND (storage.foldername(name))[1] = auth.uid()::text
  );