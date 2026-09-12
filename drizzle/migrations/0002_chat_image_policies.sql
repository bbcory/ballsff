CREATE POLICY "Members read chat images" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'chat-images');
CREATE POLICY "Members upload chat images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'chat-images' AND owner = auth.uid());
CREATE POLICY "Owner or commish deletes chat images" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'chat-images' AND (owner = auth.uid() OR public.has_role(auth.uid(), 'commish')));
